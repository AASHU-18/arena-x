// API tests with vitest + supertest.
// Prisma is mocked with a small in-memory store, so NO live database
// (and no Razorpay keys) are needed to run `npm test`.
import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

// ---------------------------------------------------------------------------
// In-memory Prisma mock. It mimics just the behaviour the API relies on,
// including the database unique constraint that prevents double booking
// (Prisma error code P2002).
// ---------------------------------------------------------------------------
vi.mock("../src/lib/prisma", () => {
  const store: any = { users: [], stations: [], bookings: [], seq: 0 };

  function reset() {
    store.users = [];
    store.bookings = [];
    store.seq = 0;
    store.stations = [
      {
        id: "station-1",
        name: "PC-01",
        type: "PC",
        specs: "RTX 4060, 240Hz",
        pricePerHour: 100,
        status: "ACTIVE",
        row: 1,
        column: 1,
      },
      {
        id: "station-2",
        name: "PS5-01",
        type: "PS5",
        specs: "PS5 + 55 inch TV",
        pricePerHour: 150,
        status: "MAINTENANCE",
        row: 1,
        column: 2,
      },
    ];
  }
  reset();

  const withStation = (booking: any) => ({
    ...booking,
    station: store.stations.find((s: any) => s.id === booking.stationId) ?? null,
  });

  const prisma: any = {
    __store: store,
    __reset: reset,

    user: {
      findUnique: vi.fn(async ({ where }: any) =>
        store.users.find(
          (u: any) =>
            (where.email && u.email === where.email) ||
            (where.id && u.id === where.id)
        ) ?? null
      ),
      create: vi.fn(async ({ data }: any) => {
        const user = {
          id: `user-${++store.seq}`,
          role: "PLAYER",
          avatarUrl: null,
          createdAt: new Date(),
          ...data,
        };
        store.users.push(user);
        return user;
      }),
      findMany: vi.fn(async () => store.users),
      count: vi.fn(async () => store.users.length),
    },

    station: {
      findMany: vi.fn(async () => store.stations),
      findUnique: vi.fn(
        async ({ where }: any) =>
          store.stations.find((s: any) => s.id === where.id) ?? null
      ),
      count: vi.fn(async () => store.stations.length),
      create: vi.fn(async ({ data }: any) => ({ id: "station-new", ...data })),
      update: vi.fn(async ({ where, data }: any) => ({ id: where.id, ...data })),
      delete: vi.fn(async ({ where }: any) => ({ id: where.id })),
    },

    booking: {
      create: vi.fn(async ({ data }: any) => {
        // Simulate @@unique([stationId, date, startTime]) from the schema.
        const clash = store.bookings.some(
          (b: any) =>
            b.stationId === data.stationId &&
            new Date(b.date).getTime() === new Date(data.date).getTime() &&
            b.startTime === data.startTime
        );
        if (clash) {
          throw Object.assign(new Error("Unique constraint failed"), {
            code: "P2002",
          });
        }
        const booking = {
          id: `booking-${++store.seq}`,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        store.bookings.push(booking);
        return withStation(booking);
      }),
      findMany: vi.fn(async ({ where }: any = {}) =>
        store.bookings
          .filter((b: any) => !where?.userId || b.userId === where.userId)
          .filter(
            (b: any) =>
              !where?.date ||
              new Date(b.date).getTime() === new Date(where.date).getTime()
          )
          .filter((b: any) => b.status !== "CANCELLED" || !where?.status)
          .map(withStation)
      ),
      findUnique: vi.fn(
        async ({ where }: any) =>
          store.bookings.find((b: any) => b.id === where.id) ?? null
      ),
      update: vi.fn(async ({ where, data }: any) => {
        const booking = store.bookings.find((b: any) => b.id === where.id);
        Object.assign(booking, data);
        return withStation(booking);
      }),
      count: vi.fn(async () => store.bookings.length),
    },

    payment: {
      upsert: vi.fn(async ({ create }: any) => ({ id: "payment-1", ...create })),
      findUnique: vi.fn(async () => null),
      update: vi.fn(async ({ data }: any) => ({ id: "payment-1", ...data })),
      aggregate: vi.fn(async () => ({ _sum: { amount: 0 } })),
    },

    tournament: {
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(async () => null),
      count: vi.fn(async () => 0),
      aggregate: vi.fn(async () => ({ _sum: { prizePool: 0 } })),
      create: vi.fn(async ({ data }: any) => ({ id: "tournament-1", ...data })),
      update: vi.fn(async ({ where, data }: any) => ({ id: where.id, ...data })),
      delete: vi.fn(async ({ where }: any) => ({ id: where.id })),
    },

    team: {
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: any) => ({ id: "team-1", ...data })),
    },
    teamMember: { create: vi.fn(async ({ data }: any) => data) },
    match: {
      findMany: vi.fn(async () => []),
      update: vi.fn(async ({ where, data }: any) => ({ id: where.id, ...data })),
    },
    leaderboard: { findMany: vi.fn(async () => []) },

    // Run the callback with the same mock as the transaction client.
    $transaction: vi.fn(async (fn: any) => fn(prisma)),
  };

  return { prisma };
});

import app from "../src/app";
import { prisma } from "../src/lib/prisma";

const mockPrisma = prisma as any;

// A date that is always in the future, so booking validation passes.
function futureDate(daysAhead = 1): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

// Register a fresh user and return the auth cookie for later requests.
async function registerUser(email = "player@example.com") {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "Test Player", email, password: "password123" });
  const setCookie = res.headers["set-cookie"] as unknown as string[];
  const cookie = setCookie?.[0]?.split(";")[0] ?? "";
  return { res, cookie };
}

beforeEach(() => {
  mockPrisma.__reset();
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
});

describe("health", () => {
  it("GET /api/health returns { ok: true }", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});

describe("auth", () => {
  it("registers a user, returns 201 and sets an httpOnly cookie", async () => {
    const { res } = await registerUser();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: "Test Player",
      email: "player@example.com",
      role: "PLAYER",
    });
    // passwordHash must never be returned
    expect(res.body.user.passwordHash).toBeUndefined();

    const setCookie = (res.headers["set-cookie"] as unknown as string[]).join(";");
    expect(setCookie).toContain("token=");
    expect(setCookie).toContain("HttpOnly");
  });

  it("rejects a duplicate email with 409", async () => {
    await registerUser();
    const { res } = await registerUser();
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it("rejects invalid registration data with 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "A", email: "not-an-email", password: "123" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Validation failed");
    expect(Array.isArray(res.body.details)).toBe(true);
  });

  it("rejects login with a wrong password with 401", async () => {
    await registerUser();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "player@example.com", password: "wrong-password" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid email or password");
  });

  it("logs in with correct credentials and sets a cookie", async () => {
    await registerUser();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "player@example.com", password: "password123" });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("player@example.com");
    expect(res.headers["set-cookie"]).toBeDefined();
  });

  it("GET /api/auth/me without a cookie returns 401", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error).toBeTruthy();
  });

  it("GET /api/auth/me with a cookie returns the user", async () => {
    const { cookie } = await registerUser();
    const res = await request(app).get("/api/auth/me").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("player@example.com");
    expect(res.body.user.passwordHash).toBeUndefined();
  });
});

describe("bookings", () => {
  it("rejects invalid booking times with 400", async () => {
    const { cookie } = await registerUser();
    const res = await request(app)
      .post("/api/bookings")
      .set("Cookie", cookie)
      .send({
        stationId: "station-1",
        date: futureDate(),
        startTime: "20:00",
        endTime: "18:00", // ends before it starts
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/endTime must be after startTime/i);
  });

  it("rejects a booking date in the past with 400", async () => {
    const { cookie } = await registerUser();
    const res = await request(app)
      .post("/api/bookings")
      .set("Cookie", cookie)
      .send({
        stationId: "station-1",
        date: "2020-01-01",
        startTime: "18:00",
        endTime: "19:00",
      });
    expect(res.status).toBe(400);
  });

  it("creates a booking and computes totalAmount on the server", async () => {
    const { cookie } = await registerUser();
    const res = await request(app)
      .post("/api/bookings")
      .set("Cookie", cookie)
      .send({
        stationId: "station-1", // pricePerHour = 100
        date: futureDate(),
        startTime: "18:00",
        endTime: "20:00", // 2 hours -> ₹200
        totalAmount: 1, // client trying to cheat: must be ignored
      });
    expect(res.status).toBe(201);
    expect(res.body.booking.status).toBe("PENDING");
    expect(res.body.booking.totalAmount).toBe(200);
  });

  it("returns 409 when the same slot is booked twice (double booking)", async () => {
    const first = await registerUser("first@example.com");
    const second = await registerUser("second@example.com");
    const payload = {
      stationId: "station-1",
      date: futureDate(),
      startTime: "18:00",
      endTime: "19:00",
    };

    const firstRes = await request(app)
      .post("/api/bookings")
      .set("Cookie", first.cookie)
      .send(payload);
    expect(firstRes.status).toBe(201);

    const secondRes = await request(app)
      .post("/api/bookings")
      .set("Cookie", second.cookie)
      .send(payload);
    expect(secondRes.status).toBe(409);
    expect(secondRes.body.error).toMatch(/just booked/i);
  });

  it("shows booked slots on GET /api/stations?date=", async () => {
    const { cookie } = await registerUser();
    const date = futureDate();
    await request(app)
      .post("/api/bookings")
      .set("Cookie", cookie)
      .send({ stationId: "station-1", date, startTime: "18:00", endTime: "19:00" });

    const res = await request(app).get(`/api/stations?date=${date}`);
    expect(res.status).toBe(200);
    const pc01 = res.body.stations.find((s: any) => s.id === "station-1");
    expect(pc01.bookedSlots).toEqual(["18:00"]);
  });
});

describe("payments (no Razorpay keys configured)", () => {
  it("POST /api/payments/order returns a clear 503", async () => {
    const { cookie } = await registerUser();
    const bookingRes = await request(app)
      .post("/api/bookings")
      .set("Cookie", cookie)
      .send({
        stationId: "station-1",
        date: futureDate(),
        startTime: "18:00",
        endTime: "19:00",
      });

    const res = await request(app)
      .post("/api/payments/order")
      .set("Cookie", cookie)
      .send({ bookingId: bookingRes.body.booking.id });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/Razorpay/i);
  });

  it("POST /api/payments/dev-confirm confirms a booking outside production", async () => {
    const { cookie } = await registerUser();
    const bookingRes = await request(app)
      .post("/api/bookings")
      .set("Cookie", cookie)
      .send({
        stationId: "station-1",
        date: futureDate(),
        startTime: "18:00",
        endTime: "19:00",
      });

    const res = await request(app)
      .post("/api/payments/dev-confirm")
      .set("Cookie", cookie)
      .send({ bookingId: bookingRes.body.booking.id });
    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe("CONFIRMED");
  });
});

describe("admin", () => {
  it("returns 403 when a non-admin hits an admin route", async () => {
    const { cookie } = await registerUser();
    const res = await request(app).get("/api/admin/stats").set("Cookie", cookie);
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/admin/i);
  });

  it("allows an admin to read stats", async () => {
    const { cookie } = await registerUser();
    // Promote the user directly in the mock store, like a DB update would.
    mockPrisma.__store.users[0].role = "ADMIN";

    const res = await request(app).get("/api/admin/stats").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body.stats).toMatchObject({ users: 1, stations: 2, revenue: 0 });
  });
});
