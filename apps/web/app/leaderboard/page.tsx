"use client";

// Leaderboard table. It refreshes live when the server emits
// "leaderboard:updated" or "score:updated" over Socket.IO.
import { useCallback, useEffect, useState } from "react";
import { api, type LeaderboardRow } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import SectionHeading from "@/components/SectionHeading";
import { Empty, ErrorBox, Loading } from "@/components/States";

export default function LeaderboardPage() {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const data = await api<{ leaderboard: LeaderboardRow[] }>("/api/leaderboard");
      setRows(data.leaderboard);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the leaderboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const socket = getSocket();
    // Quiet refresh (no spinner flash) when scores change.
    const refresh = () => load(false);
    socket.on("leaderboard:updated", refresh);
    socket.on("score:updated", refresh);
    return () => {
      socket.off("leaderboard:updated", refresh);
      socket.off("score:updated", refresh);
    };
  }, [load]);

  return (
    <section className="py-12" aria-labelledby="leaderboard-heading">
      <SectionHeading
        kicker="Rankings"
        title="Leaderboard"
        sub="Live rankings — this table updates automatically when match scores change."
      />

      {loading ? (
        <Loading label="Loading leaderboard…" />
      ) : error ? (
        <ErrorBox message={error} onRetry={() => load()} />
      ) : rows.length === 0 ? (
        <Empty message="No ranked players yet. Play a tournament match to get on the board." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-surface">
          <table className="w-full min-w-[520px] text-left">
            <caption className="sr-only">Player rankings by points</caption>
            <thead>
              <tr className="border-b border-white/10 text-sm uppercase tracking-wider text-white/50">
                <th scope="col" className="px-5 py-4">Rank</th>
                <th scope="col" className="px-5 py-4">Player</th>
                <th scope="col" className="px-5 py-4">Wins</th>
                <th scope="col" className="px-5 py-4">Losses</th>
                <th scope="col" className="px-5 py-4">Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.user.id}
                  className={`border-b border-white/5 last:border-0 ${r.rank === 1 ? "bg-accent/15" : ""}`}
                >
                  <td className="px-5 py-4 font-black text-accent">#{r.rank}</td>
                  <td className="px-5 py-4 font-bold">{r.user.name}</td>
                  <td className="px-5 py-4">{r.wins}</td>
                  <td className="px-5 py-4">{r.losses}</td>
                  <td className="px-5 py-4 font-black">{r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="pb-16" />
    </section>
  );
}
