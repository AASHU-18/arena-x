import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { ApiError, asyncHandler, isUniqueViolation } from "../lib/errors";
import { requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitSeatBooked } from "../socket";

const router = Router();

// "18:00" style 24-hour times, and "2026-12-25" style dates.
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const createBookingSchema = z.object({
  stationId: z.string().min(1, "stationId is required"),
  date: z.string().regex(DATE_PATTERN, "date must be YYYY-MM-DD"),
  startTime: z.string().regex(TIME_PATTERN, "startTime must be HH:MM (24-hour)"),
  endTime: z.string().regex(TIME_PATTERN, "endTime must be HH:MM (24-hour)"),
});

// "18:30" -> 1110 (minutes since midnight), so times are easy to compare.
function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// POST /api/bookings (auth) -> 201 { booking } with status PENDING.
// The price is ALWAYS calculated on the server from station.pricePerHour —
// a totalAmount sent by the client is ignored (zod strips unknown fields),
// so nobody can book a ₹200 slot for ₹1 by editing the request.
router.post(
  "/",
  requireAuth,
  validate(createBookingSchema),
  asyncHandler(async (req, res) => {
    const { stationId, date, startTime, endTime } = req.body as z.infer<
      typeof createBookingSchema
    >;

    const start = toMinutes(startTime);
    const end = toMinutes(endTime);
    if (end <= start) {
      throw new ApiError(400, "endTime must be after startTime");
    }

    // Reject bookings in the past (string compare works for YYYY-MM-DD).
    const today = new Date().toISOString().slice(0, 10);
    if (date < today) {
      throw new ApiError(400, "You cannot book a date in the past");
    }

    const station = await prisma.station.findUnique({ where: { id: stationId } });
    if (!station) {
      throw new ApiError(404, "Station not found");
    }
    if (station.status !== "ACTIVE") {
      throw new ApiError(400, "This station is under maintenance and cannot be booked");
    }

    const hours = (end - start) / 60;
    const totalAmount = Math.round(station.pricePerHour * hours);

    let booking;
    try {
      booking = await prisma.booking.create({
        data: {
          userId: req.user!.id,
          stationId,
          date: new Date(`${date}T00:00:00.000Z`),
          startTime,
          endTime,
          status: "PENDING",
          totalAmount,
        },
        include: { station: true },
      });
    } catch (err) {
      // The database has @@unique([stationId, date, startTime]), so even if
      // two users click "Book" at the exact same moment, only one succeeds.
      // The loser gets this clear 409 instead of a raw database error.
      if (isUniqueViolation(err)) {
        throw new ApiError(
          409,
          "That slot was just booked by someone else. Please pick another slot."
        );
      }
      throw err;
    }

    // Tell every open seat-map page to refresh this slot in real time.
    emitSeatBooked({
      bookingId: booking.id,
      stationId,
      date,
      startTime,
      status: booking.status,
    });

    res.status(201).json({ booking });
  })
);

// GET /api/bookings/me (auth) -> my bookings, newest first, with station info
router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user!.id },
      include: { station: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ bookings });
  })
);

// POST /api/bookings/:id/cancel (auth, owner or admin) -> { booking } CANCELLED
router.post(
  "/:id/cancel",
  requireAuth,
  asyncHandler(async (req, res) => {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
    });
    if (!booking) {
      throw new ApiError(404, "Booking not found");
    }
    if (booking.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw new ApiError(403, "You can only cancel your own bookings");
    }
    if (booking.status === "CANCELLED") {
      res.json({ booking });
      return;
    }

    const cancelled = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CANCELLED" },
      include: { station: true },
    });
    res.json({ booking: cancelled });
  })
);

export default router;
