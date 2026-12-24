import { Router } from "express";
import { z } from "zod";
import crypto from "crypto";
import Razorpay from "razorpay";
import { prisma } from "../lib/prisma";
import { ApiError, asyncHandler } from "../lib/errors";
import { requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitSeatBooked } from "../socket";

const router = Router();

// Razorpay keys come from .env (TEST keys: rzp_test_...).
// If they are missing or still the .env.example placeholders, payment
// endpoints return a clear 503 instead of crashing or faking success.
function razorpayKeys(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const isPlaceholder = (value?: string) =>
    !value || /x{4,}/i.test(value) || value.startsWith("your_");
  if (isPlaceholder(keyId) || isPlaceholder(keySecret)) {
    return null;
  }
  return { keyId: keyId!, keySecret: keySecret! };
}

const PAYMENTS_NOT_CONFIGURED =
  "Online payments are not configured yet. Add Razorpay test keys " +
  "(RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) to apps/api/.env — see .env.example. " +
  "For local development you can confirm a booking with POST /api/payments/dev-confirm.";

// Load a booking and make sure it belongs to the logged-in user.
async function getOwnBooking(bookingId: string, userId: string) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) {
    throw new ApiError(404, "Booking not found");
  }
  if (booking.userId !== userId) {
    throw new ApiError(403, "This booking does not belong to you");
  }
  return booking;
}

const orderSchema = z.object({ bookingId: z.string().min(1) });

// POST /api/payments/order (auth) { bookingId }
// Creates a Razorpay order for the booking amount and returns what the
// frontend needs to open Razorpay Checkout: { order, keyId, bookingId }.
router.post(
  "/order",
  requireAuth,
  validate(orderSchema),
  asyncHandler(async (req, res) => {
    const keys = razorpayKeys();
    if (!keys) {
      throw new ApiError(503, PAYMENTS_NOT_CONFIGURED);
    }

    const { bookingId } = req.body as z.infer<typeof orderSchema>;
    const booking = await getOwnBooking(bookingId, req.user!.id);
    if (booking.status === "CONFIRMED") {
      throw new ApiError(400, "This booking is already paid and confirmed");
    }
    if (booking.status === "CANCELLED") {
      throw new ApiError(400, "This booking was cancelled");
    }

    const razorpay = new Razorpay({
      key_id: keys.keyId,
      key_secret: keys.keySecret,
    });

    // Razorpay amounts are in paise (smallest unit): ₹200 -> 20000.
    const amountPaise = booking.totalAmount * 100;
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: booking.id,
    });

    // Save (or refresh, if the user retries) the Payment row for this booking.
    await prisma.payment.upsert({
      where: { bookingId: booking.id },
      create: {
        bookingId: booking.id,
        razorpayOrderId: order.id,
        amount: amountPaise,
        status: "CREATED",
      },
      update: {
        razorpayOrderId: order.id,
        amount: amountPaise,
        status: "CREATED",
      },
    });

    res.json({
      order: { id: order.id, amount: order.amount, currency: order.currency },
      keyId: keys.keyId,
      bookingId: booking.id,
    });
  })
);

const verifySchema = z.object({
  bookingId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

// POST /api/payments/verify (auth)
// After Razorpay Checkout succeeds, the frontend sends us the payment ids +
// signature. We NEVER trust the frontend's word that payment happened:
// we recompute the HMAC signature with our secret key and compare.
// Only then do we mark Payment PAID + Booking CONFIRMED, in one transaction.
router.post(
  "/verify",
  requireAuth,
  validate(verifySchema),
  asyncHandler(async (req, res) => {
    const keys = razorpayKeys();
    if (!keys) {
      throw new ApiError(503, PAYMENTS_NOT_CONFIGURED);
    }

    const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body as z.infer<typeof verifySchema>;

    const booking = await getOwnBooking(bookingId, req.user!.id);
    const payment = await prisma.payment.findUnique({
      where: { bookingId: booking.id },
    });
    if (!payment || payment.razorpayOrderId !== razorpay_order_id) {
      throw new ApiError(400, "Payment order does not match this booking");
    }

    // Expected signature = HMAC-SHA256("order_id|payment_id", key_secret)
    const expected = crypto
      .createHmac("sha256", keys.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    // timingSafeEqual compares in constant time (no timing attacks).
    // It throws if lengths differ, so check length first.
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(razorpay_signature);
    const signatureValid =
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

    if (!signatureValid) {
      throw new ApiError(400, "Payment verification failed: invalid signature");
    }

    // Transaction: both updates succeed together, or neither does.
    const confirmedBooking = await prisma.$transaction(async (tx: any) => {
      await tx.payment.update({
        where: { bookingId: booking.id },
        data: { status: "PAID", razorpayPaymentId: razorpay_payment_id },
      });
      return tx.booking.update({
        where: { id: booking.id },
        data: { status: "CONFIRMED" },
        include: { station: true },
      });
    });

    emitSeatBooked({
      bookingId: confirmedBooking.id,
      stationId: confirmedBooking.stationId,
      date: new Date(confirmedBooking.date).toISOString().slice(0, 10),
      startTime: confirmedBooking.startTime,
      status: confirmedBooking.status,
    });

    res.json({ booking: confirmedBooking });
  })
);

// POST /api/payments/dev-confirm (auth) { bookingId }
// ⚠️ LOCAL DEVELOPMENT ONLY ⚠️
// Confirms a booking WITHOUT any payment, so the full booking flow can be
// demoed before Razorpay keys are set up. Disabled (404) in production.
router.post(
  "/dev-confirm",
  requireAuth,
  validate(orderSchema),
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV === "production") {
      throw new ApiError(404, "Route not found");
    }

    const { bookingId } = req.body as z.infer<typeof orderSchema>;
    const booking = await getOwnBooking(bookingId, req.user!.id);
    if (booking.status === "CANCELLED") {
      throw new ApiError(400, "This booking was cancelled");
    }

    const confirmed = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CONFIRMED" },
      include: { station: true },
    });

    emitSeatBooked({
      bookingId: confirmed.id,
      stationId: confirmed.stationId,
      date: new Date(confirmed.date).toISOString().slice(0, 10),
      startTime: confirmed.startTime,
      status: confirmed.status,
    });

    res.json({ booking: confirmed });
  })
);

export default router;
