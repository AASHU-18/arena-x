"use client";

// Tournament list with client-side game + status filters.
// We fetch once, then filter in memory — instant, no extra requests.
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type Tournament } from "@/lib/api";
import SectionHeading from "@/components/SectionHeading";
import TournamentCard from "@/components/TournamentCard";
import { Empty, ErrorBox, Loading } from "@/components/States";

const STATUSES = ["ALL", "UPCOMING", "LIVE", "COMPLETED"] as const;

export default function TournamentsPage() {
  const [all, setAll] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState("ALL");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ tournaments: Tournament[] }>("/api/tournaments");
      setAll(data.tournaments);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load tournaments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Game options come from the data itself, so new games appear automatically.
  const games = useMemo(() => ["ALL", ...Array.from(new Set(all.map((t) => t.game)))], [all]);

  const filtered = all.filter(
    (t) => (game === "ALL" || t.game === game) && (status === "ALL" || t.status === status),
  );

  return (
    <section className="py-12" aria-labelledby="tournaments-heading">
      <SectionHeading kicker="Compete" title="Tournaments" sub="Pick your game, register your team, win the prize pool." />

      {/* Filters */}
      <div className="mb-8 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="game-filter" className="label">Game</label>
          <select id="game-filter" className="input !w-auto" value={game} onChange={(e) => setGame(e.target.value)}>
            {games.map((g) => (
              <option key={g} value={g}>{g === "ALL" ? "All games" : g}</option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="label">Status</legend>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                aria-pressed={status === s}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  status === s ? "bg-accent text-white" : "border border-white/20 text-white/70 hover:border-accent"
                }`}
              >
                {s === "ALL" ? "All" : s}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {loading ? (
        <Loading label="Loading tournaments…" />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <Empty message="No tournaments match these filters yet." />
      ) : (
        <div className="grid gap-5 pb-16 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <TournamentCard key={t.id} tournament={t} />
          ))}
        </div>
      )}
    </section>
  );
}
