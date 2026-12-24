"use client";

// Player dashboard: profile, my bookings (with cancel), my teams,
// and match history — all from one GET /api/dashboard/me call.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, api, formatDate, inr, type Booking, type Match, type Team, type User } from "@/lib/api";
import SectionHeading from "@/components/SectionHeading";
import { Empty, ErrorBox, Loading } from "@/components/States";

interface DashboardData {
  user: User;
  bookings: Booking[];
  teams: Team[];
  matches: Match[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNeedsLogin(false);
    try {
      setData(await api<DashboardData>("/api/dashboard/me"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setNeedsLogin(true);
      else setError(e instanceof Error ? e.message : "Could not load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function cancelBooking(id: string) {
    setCancellingId(id);
    setNotice(null);
    try {
      await api(`/api/bookings/${id}/cancel`, { method: "POST" });
      setNotice("Booking cancelled.");
      load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not cancel this booking.");
    } finally {
      setCancellingId(null);
    }
  }

  if (loading) return <div className="py-12"><Loading label="Loading your dashboard…" /></div>;

  if (needsLogin) {
    return (
      <section className="mx-auto max-w-md py-20 text-center" aria-labelledby="login-needed-heading">
        <h1 id="login-needed-heading" className="text-3xl font-black">Log in to see your dashboard</h1>
        <p className="mt-3 text-white/60">Your bookings, teams and matches live here.</p>
        <Link href="/login" className="btn-primary mt-6 shadow-glow">Log in</Link>
        <p className="mt-4 text-white/60">
          No account yet? <Link href="/register" className="font-bold text-violet-300">Register</Link>
        </p>
      </section>
    );
  }

  if (error || !data) {
    return <div className="py-12"><ErrorBox message={error ?? "Dashboard unavailable."} onRetry={load} /></div>;
  }

  const { user, bookings, teams, matches } = data;

  return (
    <section className="py-12" aria-labelledby="dashboard-heading">
      <SectionHeading kicker="Dashboard" title={`Hi, ${user.name}`} sub={`${user.email}${user.role ? ` · ${user.role}` : ""}`} />

      {notice && (
        <p role="status" className="mb-6 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 font-semibold text-violet-200">
          {notice}
        </p>
      )}

      {/* My bookings */}
      <h2 className="text-2xl font-black">My bookings</h2>
      {bookings.length === 0 ? (
        <div className="mt-4">
          <Empty message="No bookings yet." />
          <p className="mt-4"><Link href="/booking" className="btn-primary">Book a station</Link></p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface px-5 py-4">
              <div>
                <p className="font-bold">
                  {b.station?.name ?? "Station"} · {formatDate(b.date)} · {b.startTime}–{b.endTime}
                </p>
                <p className="text-sm text-white/55">
                  {inr(b.totalAmount)} · <span className="font-semibold text-violet-300">{b.status}</span>
                </p>
              </div>
              {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                <button
                  type="button"
                  onClick={() => cancelBooking(b.id)}
                  disabled={cancellingId === b.id}
                  className="rounded-full border border-red-400/60 px-4 py-2 text-sm font-bold text-red-300 transition hover:bg-red-500/15 disabled:opacity-50"
                  aria-label={`Cancel booking for ${b.station?.name ?? "station"} on ${formatDate(b.date)} at ${b.startTime}`}
                >
                  {cancellingId === b.id ? "Cancelling…" : "Cancel booking"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* My teams */}
      <h2 className="mt-12 text-2xl font-black">My teams</h2>
      {teams.length === 0 ? (
        <div className="mt-4"><Empty message="You have not registered a team yet. Join a tournament to create one." /></div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <li key={team.id} className="rounded-xl border border-white/10 bg-surface px-5 py-4">
              <p className="font-bold">{team.name}</p>
              {team.tournament && (
                <p className="text-sm text-white/55">
                  {team.tournament.title} · {team.tournament.game}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Match history */}
      <h2 className="mt-12 text-2xl font-black">Match history</h2>
      {matches.length === 0 ? (
        <div className="mt-4 pb-16"><Empty message="No matches played yet." /></div>
      ) : (
        <ul className="mt-4 space-y-3 pb-16">
          {matches.map((m) => (
            <li key={m.id} className="rounded-2xl border border-white/10 bg-surface px-5 py-4">
              <p className="flex flex-wrap items-center justify-between gap-2 font-bold">
                <span>{m.teamA?.name ?? "TBD"}</span>
                <span className="text-accent">{m.scoreA} – {m.scoreB}</span>
                <span>{m.teamB?.name ?? "TBD"}</span>
              </p>
              <p className="mt-1 text-sm text-white/55">
                {m.tournament ? `${m.tournament.title} · ` : ""}Round {m.round} · {m.status}
                {m.winner ? ` · Winner: ${m.winner.name}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
