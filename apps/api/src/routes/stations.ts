import { Router } from "express";
import { prisma } from "../lib/prisma";
import { ApiError, asyncHandler } from "../lib/errors";

const router = Router();

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/stations?date=YYYY-MM-DD
// -> { stations: [{ ...station, bookedSlots: ["18:00", "19:00"] }] }
// bookedSlots tells the seat-map UI which start times are already taken
// on that date (cancelled bookings do not block a slot).
// Without ?date=, bookedSlots is simply an empty array.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const date = typeof req.query.date === "string" ? req.query.date : undefined;
    if (date !== undefined && !DATE_PATTERN.test(date)) {
      throw new ApiError(400, "date must be in YYYY-MM-DD format");
    }

    const stations = await prisma.station.findMany({
      orderBy: [{ row: "asc" }, { column: "asc" }],
    });

    // One query for all bookings that day, then group by station in memory
    // (avoids an N+1 query per station).
    const bookedByStation = new Map<string, string[]>();
    if (date) {
      const bookings = await prisma.booking.findMany({
        where: {
          date: new Date(`${date}T00:00:00.000Z`),
          status: { not: "CANCELLED" },
        },
        select: { stationId: true, startTime: true },
      });
      for (const booking of bookings) {
        const slots = bookedByStation.get(booking.stationId) ?? [];
        slots.push(booking.startTime);
        bookedByStation.set(booking.stationId, slots);
      }
    }

    res.json({
      // `any` until `db:generate` provides Prisma types (see lib/prisma.ts)
      stations: stations.map((station: any) => ({
        ...station,
        bookedSlots: bookedByStation.get(station.id) ?? [],
      })),
    });
  })
);

export default router;
