"use client";

// Card for one tournament; whole card is a link to the detail page.
import Link from "next/link";
import { motion } from "framer-motion";
import { formatDate, inr, type Tournament } from "@/lib/api";

const statusStyle: Record<string, string> = {
  UPCOMING: "bg-accent/20 text-violet-300",
  LIVE: "bg-red-500/20 text-red-300",
  COMPLETED: "bg-white/10 text-white/50",
};

export default function TournamentCard({ tournament }: { tournament: Tournament }) {
  const t = tournament;
  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.35 }}
      className="rounded-2xl border border-white/10 bg-surface p-6 transition hover:border-accent/60 hover:shadow-glow"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-accent">{t.game}</p>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyle[t.status] ?? "bg-white/10 text-white/60"}`}>
          {t.status}
        </span>
      </div>
      <h3 className="mt-3 text-xl font-black leading-snug">
        <Link href={`/tournaments/${t.id}`} className="hover:text-violet-300">
          {t.title}
        </Link>
      </h3>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-white/50">Prize pool</dt>
          <dd className="font-bold">{inr(t.prizePool)}</dd>
        </div>
        <div>
          <dt className="text-white/50">Entry</dt>
          <dd className="font-bold">{t.entryFee === 0 ? "Free" : inr(t.entryFee)}</dd>
        </div>
        <div>
          <dt className="text-white/50">Starts</dt>
          <dd className="font-bold">{formatDate(t.startDate)}</dd>
        </div>
      </dl>
      <Link
        href={`/tournaments/${t.id}`}
        className="mt-5 inline-block rounded-full bg-accent px-5 py-2 text-sm font-bold text-white transition hover:bg-accentDark"
        aria-label={`View ${t.title} details and register your team`}
      >
        View &amp; register
      </Link>
    </motion.article>
  );
}
