// lib/api.ts — one typed wrapper for every API call.
//
// Why one wrapper? So base URL, cookies and error handling live in
// exactly one place. Pages just call api<T>("/api/...") and get
// typed data back, or an ApiError with the HTTP status attached.

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** Error thrown for any non-2xx response. `status` lets pages react
 *  differently to 401 (login), 409 (conflict), 503 (payments off)... */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...options,
      // Send the login cookie with every request (auth is cookie-based).
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers ?? {}),
      },
    });
  } catch {
    // fetch itself failed: API is down / network problem.
    throw new ApiError(0, "Could not reach the Arena X server. Is the API running?");
  }

  // The API always replies with JSON; guard anyway so a broken
  // response shows a friendly message instead of crashing.
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

/** Small helper for POST/PATCH bodies. */
export function jsonBody(body: unknown): RequestInit {
  return { body: JSON.stringify(body) };
}

// ---------- Shared types (mirror the Prisma models) ----------

export interface User {
  id: string;
  name: string;
  email: string;
  role?: "PLAYER" | "ADMIN";
  createdAt?: string;
}

export interface Station {
  id: string;
  name: string;
  type: "PC" | "PS5" | "XBOX" | string;
  specs: string;
  pricePerHour: number;
  status: "ACTIVE" | "MAINTENANCE" | string;
  row: number;
  column: number;
  // Slots already booked on the requested date. The API may send
  // plain "18:00" strings or objects — isSlotBooked() handles both.
  bookedSlots?: Array<string | { startTime: string }>;
}

export function isSlotBooked(station: Station, startTime: string): boolean {
  return (station.bookedSlots ?? []).some((slot) =>
    typeof slot === "string" ? slot === startTime : slot.startTime === startTime,
  );
}

export interface Booking {
  id: string;
  stationId?: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  totalAmount: number;
  station?: Pick<Station, "id" | "name" | "type">;
  createdAt?: string;
}

export interface Tournament {
  id: string;
  title: string;
  game: string;
  prizePool: number;
  entryFee: number;
  startDate: string;
  maxTeams: number;
  status: "UPCOMING" | "LIVE" | "COMPLETED" | string;
  bannerUrl?: string | null;
  teams?: Team[];
  matches?: Match[];
  _count?: { teams?: number };
}

export interface Team {
  id: string;
  name: string;
  captainId?: string;
  tournamentId?: string;
  captain?: { id: string; name: string };
  tournament?: Pick<Tournament, "id" | "title" | "game">;
  createdAt?: string;
}

export interface Match {
  id: string;
  tournamentId?: string;
  round: number;
  scoreA: number;
  scoreB: number;
  status: string;
  scheduledAt?: string | null;
  teamA?: { id: string; name: string } | null;
  teamB?: { id: string; name: string } | null;
  winner?: { id: string; name: string } | null;
  tournament?: Pick<Tournament, "id" | "title" | "game">;
}

export interface LeaderboardRow {
  rank: number;
  user: { id: string; name: string };
  wins: number;
  losses: number;
  points: number;
}

export interface PublicStats {
  tournaments: number;
  stations: number;
  players: number;
  totalPrizePool: number;
}

export interface AdminStats {
  users: number;
  stations: number;
  tournaments: number;
  bookings: number;
  revenue: number;
}

// ---------- Formatting helpers ----------

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
