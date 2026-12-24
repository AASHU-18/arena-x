"use client";

// Home page: hero, live stats, upcoming tournaments, pricing, CTA.
// Everything is fetched in the browser (useEffect), so the build
// never needs the API to be running.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { api, inr, type PublicStats, type Tournament } from "@/lib/api";
import SectionHeading from "@/components/SectionHeading";
import StatCard from "@/components/StatCard";
import TournamentCard from "@/components/TournamentCard";
import { Empty, ErrorBox, Loading } from "@/components/States";

const PRICING = [
  { name: "PC Arena", price: 99, detail: "RTX gaming PCs, 240Hz monitors, mechanical keyboards." },
  { name: "PS5 Lounge", price: 199, detail: "PlayStation 5 on a big screen with DualSense controllers." },
  { name: "Xbox Zone", price: 179, detail: "Xbox Series X, Game Pass library included." },
];

export default function HomePage() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Both requests run in parallel — faster than one after another.
      const [statsRes, tournamentsRes] = await Promise.all([
        api<{ stats: PublicStats }>("/api/stats/public"),
        api<{ tournaments: Tournament[] }>("/api/tournaments?status=UPCOMING"),
      ]);
      setStats(statsRes.stats);
      setTournaments(tournamentsRes.tournaments.slice(0, 3));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="py-16 text-center sm:py-24" aria-labelledby="hero-heading">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <p className="text-xs font-extrabold uppercase tracking-[0.35em] text-accent">Gaming café · Tournaments · Leaderboard</p>
          <h1 id="hero-heading" className="mx-auto mt-4 max-w-3xl text-5xl font-black leading-[1.05] tracking-tight sm:text-7xl">
            Your arena.
            <br />
            Your <span className="text-accent">victory.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/65">
            Book a high-end PC or console in seconds, squad up for BGMI and Valorant
            tournaments, and climb the live leaderboard.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/booking" className="btn-primary shadow-glow">Book a station</Link>
            <Link href="/tournaments" className="btn-ghost">Join a tournament</Link>
          </div>
        </motion.div>
      </section>

      {/* ---------- Live stats ---------- */}
      <section aria-label="Arena X in numbers" className="pb-16">
        {loading ? (
          <Loading label="Loading live stats…" />
        ) : error ? (
          <ErrorBox message={error} onRetry={load} />
        ) : stats ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Tournaments" value={String(stats.tournaments)} />
            <StatCard label="Gaming stations" value={String(stats.stations)} />
            <StatCard label="Players" value={String(stats.players)} />
            <StatCard label="Total prize pool" value={inr(stats.totalPrizePool)} />
          </div>
        ) : null}
      </section>

      {/* ---------- Upcoming tournaments ---------- */}
      <section aria-labelledby="upcoming-heading" className="pb-16">
        <SectionHeading kicker="Compete" title="Upcoming tournaments" sub="Register your team before slots fill up." />
        {loading ? (
          <Loading label="Loading tournaments…" />
        ) : error ? (
          <ErrorBox message={error} onRetry={load} />
        ) : tournaments.length === 0 ? (
          <Empty message="No upcoming tournaments right now. Check back soon — or book a station and practice." />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {tournaments.map((t) => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
            <p className="mt-6 text-center">
              <Link href="/tournaments" className="font-bold text-violet-300 hover:text-white">
                See all tournaments →
              </Link>
            </p>
          </>
        )}
      </section>

      {/* ---------- Pricing ---------- */}
      <section aria-labelledby="pricing-heading" className="pb-16">
        <SectionHeading kicker="Pricing" title="Simple hourly rates" sub="Pay only for the hours you play. No membership needed." />
        <div className="grid gap-5 sm:grid-cols-3">
          {PRICING.map((p) => (
            <article key={p.name} className="rounded-2xl border border-white/10 bg-surface p-6">
              <h3 className="text-lg font-black">{p.name}</h3>
              <p className="mt-3">
                <span className="text-4xl font-black text-accent">{inr(p.price)}</span>
                <span className="text-white/50"> / hour</span>
              </p>
              <p className="mt-3 text-sm text-white/60">{p.detail}</p>
              <Link href="/booking" className="btn-primary mt-5 !px-5 !py-2 text-sm" aria-label={`Book ${p.name} at ${inr(p.price)} per hour`}>
                Book now
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- Final CTA ---------- */}
      <section className="mb-20 rounded-3xl border border-accent/40 bg-surface px-6 py-12 text-center" aria-labelledby="cta-heading">
        <h2 id="cta-heading" className="text-3xl font-black sm:text-4xl">Ready to play?</h2>
        <p className="mx-auto mt-3 max-w-md text-white/65">
          Pick your station and time slot — live availability, instant confirmation after payment.
        </p>
        <Link href="/booking" className="btn-primary mt-6 shadow-glow">Book your station</Link>
      </section>
    </>
  );
}
