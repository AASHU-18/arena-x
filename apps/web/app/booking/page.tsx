"use client";

// Booking flow, step by step:
//  1. Pick a date + 1-hour time slot.
//  2. Seat map loads stations for that date; booked seats are disabled.
//     Socket event "seat:booked" refetches, so seats update live.
//  3. Confirm -> POST /api/bookings creates a PENDING booking.
//  4. Pay -> POST /api/payments/order, then Razorpay checkout, then
//     POST /api/payments/verify (server checks the signature).
//     If payments are not configured (503), offer the local-dev
//     confirm button instead — clearly labelled, dev only.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, api, inr, isSlotBooked, jsonBody, type Booking, type Station } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import SectionHeading from "@/components/SectionHeading";
import SeatMap from "@/components/SeatMap";
import { Empty, ErrorBox, Loading } from "@/components/States";

// Hourly slots from 10:00 to 21:00 (last booking ends 22:00).
const SLOTS = Array.from({ length: 12 }, (_, i) => `${String(10 + i).padStart(2, "0")}:00`);
const endOf = (start: string) => `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00`;
const today = () => new Date().toISOString().slice(0, 10);

type Step = "pick" | "pay" | "done";

export default function BookingPage() {
  const [date, setDate] = useState(today());
  const [slot, setSlot] = useState("18:00");
  const [stations, setStations] = useState<Station[]>([]);
  const [selected, setSelected] = useState<Station | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [step, setStep] = useState<Step>("pick");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paymentsOff, setPaymentsOff] = useState(false); // true after a 503
  const [needsLogin, setNeedsLogin] = useState(false);

  const loadStations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ stations: Station[] }>(`/api/stations?date=${date}`);
      setStations(data.stations);
      // If our pick just got booked by someone else, clear it.
      setSelected((prev) => {
        if (!prev) return prev;
        const fresh = data.stations.find((s) => s.id === prev.id);
        return fresh && !isSlotBooked(fresh, slot) && fresh.status === "ACTIVE" ? fresh : null;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load stations.");
    } finally {
      setLoading(false);
    }
    // slot is read for the stale-pick check; refetch is driven by date/socket.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    loadStations();
  }, [loadStations]);

  // Live updates: when anyone books a seat, refresh the map.
  useEffect(() => {
    const socket = getSocket();
    const onSeatBooked = () => {
      setNotice("A seat was just booked — availability updated live.");
      loadStations();
    };
    socket.on("seat:booked", onSeatBooked);
    return () => {
      socket.off("seat:booked", onSeatBooked);
    };
  }, [loadStations]);

  async function confirmBooking() {
    if (!selected) return;
    setBusy(true);
    setPayError(null);
    setNeedsLogin(false);
    try {
      const data = await api<{ booking: Booking }>("/api/bookings", {
        method: "POST",
        ...jsonBody({ stationId: selected.id, date, startTime: slot, endTime: endOf(slot) }),
      });
      setBooking(data.booking);
      setStep("pay");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setNeedsLogin(true);
      setPayError(e instanceof Error ? e.message : "Booking failed.");
      if (e instanceof ApiError && e.status === 409) loadStations(); // seat taken meanwhile
    } finally {
      setBusy(false);
    }
  }

  // Load Razorpay's checkout script once, on demand.
  function loadRazorpayScript(): Promise<boolean> {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function payWithRazorpay() {
    if (!booking) return;
    setBusy(true);
    setPayError(null);
    try {
      const data = await api<{
        order: { id: string; amount: number; currency: string };
        keyId: string;
        bookingId: string;
      }>("/api/payments/order", { method: "POST", ...jsonBody({ bookingId: booking.id }) });

      if (!(await loadRazorpayScript()) || !window.Razorpay) {
        setPayError("Could not load the Razorpay checkout. Check your connection and retry.");
        return;
      }

      const checkout = new window.Razorpay({
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency,
        order_id: data.order.id,
        name: "Arena X",
        description: `Station booking ${booking.date} ${booking.startTime}`,
        handler: async (response) => {
          // Never trust the browser: the server verifies the signature.
          try {
            const verified = await api<{ booking: Booking }>("/api/payments/verify", {
              method: "POST",
              ...jsonBody({ bookingId: booking.id, ...response }),
            });
            setBooking(verified.booking);
            setStep("done");
          } catch (e) {
            setPayError(e instanceof Error ? e.message : "Payment verification failed.");
          } finally {
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      checkout.open();
    } catch (e) {
      if (e instanceof ApiError && e.status === 503) {
        // Razorpay keys not configured on the server (local dev).
        setPaymentsOff(true);
        setPayError("Online payments are not configured on this server yet (Razorpay keys missing).");
      } else {
        setPayError(e instanceof Error ? e.message : "Could not start payment.");
      }
      setBusy(false);
    }
  }

  async function devConfirm() {
    if (!booking) return;
    setBusy(true);
    setPayError(null);
    try {
      const data = await api<{ booking: Booking }>("/api/payments/dev-confirm", {
        method: "POST",
        ...jsonBody({ bookingId: booking.id }),
      });
      setBooking(data.booking);
      setStep("done");
    } catch (e) {
      setPayError(e instanceof Error ? e.message : "Dev confirm failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="py-12" aria-labelledby="booking-heading">
      <SectionHeading
        kicker="Book"
        title="Book your station"
        sub="Pick a date and time, choose your seat on the map, then pay to confirm."
      />

      {notice && step === "pick" && (
        <p role="status" className="mb-5 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm font-semibold text-violet-200">
          {notice}
        </p>
      )}

      {step === "done" && booking ? (
        <div className="rounded-3xl border border-emerald-500/40 bg-emerald-500/10 px-6 py-10 text-center" role="status">
          <h2 className="text-3xl font-black">Booking confirmed 🎮</h2>
          <p className="mt-3 text-white/75">
            {booking.station?.name ?? selected?.name} · {booking.date} · {booking.startTime}–{booking.endTime} ·{" "}
            {inr(booking.totalAmount)} · Status: {booking.status}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard" className="btn-primary">View my bookings</Link>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setStep("pick");
                setBooking(null);
                setSelected(null);
                setPaymentsOff(false);
                loadStations();
              }}
            >
              Book another
            </button>
          </div>
        </div>
      ) : step === "pay" && booking ? (
        <div className="mx-auto max-w-lg rounded-3xl border border-white/10 bg-surface p-6" aria-labelledby="pay-heading">
          <h2 id="pay-heading" className="text-2xl font-black">Almost done — pay to confirm</h2>
          <dl className="mt-4 space-y-2 text-white/75">
            <div className="flex justify-between"><dt>Station</dt><dd className="font-bold text-white">{booking.station?.name ?? selected?.name}</dd></div>
            <div className="flex justify-between"><dt>Date</dt><dd className="font-bold text-white">{booking.date}</dd></div>
            <div className="flex justify-between"><dt>Time</dt><dd className="font-bold text-white">{booking.startTime}–{booking.endTime}</dd></div>
            <div className="flex justify-between border-t border-white/10 pt-2"><dt>Total</dt><dd className="font-black text-accent">{inr(booking.totalAmount)}</dd></div>
          </dl>

          {payError && <p role="alert" className="mt-4 font-semibold text-red-300">{payError}</p>}

          <button type="button" onClick={payWithRazorpay} disabled={busy} className="btn-primary mt-6 w-full shadow-glow">
            {busy ? "Please wait…" : `Pay ${inr(booking.totalAmount)} with Razorpay`}
          </button>

          {paymentsOff && (
            <div className="mt-5 rounded-xl border border-dashed border-amber-400/50 bg-amber-400/10 p-4 text-center">
              <p className="text-sm font-semibold text-amber-200">
                Local development only: confirm this booking without a real payment.
                Never enable this in production.
              </p>
              <button type="button" onClick={devConfirm} disabled={busy} className="btn-ghost mt-3 !py-2 text-sm">
                Dev-confirm booking (local only)
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Date + slot pickers */}
          <div className="mb-8 flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="booking-date" className="label">Date</label>
              <input
                id="booking-date"
                type="date"
                className="input !w-auto [color-scheme:dark]"
                value={date}
                min={today()}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSelected(null);
                }}
              />
            </div>
            <fieldset>
              <legend className="label">Time slot (1 hour)</legend>
              <div className="flex max-w-xl flex-wrap gap-2">
                {SLOTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setSlot(s);
                      setSelected(null);
                    }}
                    aria-pressed={slot === s}
                    className={`rounded-full px-3.5 py-2 text-sm font-bold transition ${
                      slot === s ? "bg-accent text-white" : "border border-white/20 text-white/70 hover:border-accent"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          {/* Seat map */}
          {loading ? (
            <Loading label="Loading stations…" />
          ) : error ? (
            <ErrorBox message={error} onRetry={loadStations} />
          ) : stations.length === 0 ? (
            <Empty message="No stations are set up yet. An admin can add stations from the Admin page." />
          ) : (
            <SeatMap stations={stations} startTime={slot} selectedId={selected?.id ?? null} onSelect={setSelected} />
          )}

          {/* Selection summary + confirm */}
          <div className="mt-8 rounded-2xl border border-white/10 bg-surface p-6">
            {selected ? (
              <p className="text-white/75">
                <span className="font-black text-white">{selected.name}</span> ({selected.type}) — {selected.specs}
                <br />
                {date} · {slot}–{endOf(slot)} · <span className="font-black text-accent">{inr(selected.pricePerHour)}</span>
              </p>
            ) : (
              <p className="text-white/60">Select an available station above to continue.</p>
            )}

            {payError && (
              <p role="alert" className="mt-3 font-semibold text-red-300">
                {payError}{" "}
                {needsLogin && <Link href="/login" className="underline">Log in →</Link>}
              </p>
            )}

            <button type="button" onClick={confirmBooking} disabled={!selected || busy} className="btn-primary mt-5 shadow-glow">
              {busy ? "Booking…" : "Confirm booking"}
            </button>
          </div>
        </>
      )}
      <div className="pb-16" />
    </section>
  );
}
