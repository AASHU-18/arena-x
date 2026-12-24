"use client";

// Tournament detail: info, registered teams, bracket (matches grouped
// by round), and the team-registration form.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ApiError, api, formatDate, inr, jsonBody, type Match, type Tournament } from "@/lib/api";
import { Empty, ErrorBox, Loading } from "@/components/States";

export default function TournamentDetailPage({ params }: { params: { id: string } }) {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [teamName, setTeamName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<{ tournament: Tournament }>(`/api/tournaments/${params.id}`);
      setTournament(data.tournament);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this tournament.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function registerTeam(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setNeedsLogin(false);
    setSubmitting(true);
    try {
      await api(`/api/tournaments/${params.id}/register-team`, {
        method: "POST",
        ...jsonBody({ name: teamName.trim() }),
      });
      setFormSuccess(`Team “${teamName.trim()}” registered. See you in the arena!`);
      setTeamName("");
      load(); // refresh the teams list
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsLogin(true);
        setFormError("You need to log in before registering a team.");
      } else if (err instanceof ApiError && err.status === 409) {
        // e.g. team name taken, or you already captained a team here
        setFormError(err.message);
      } else {
        setFormError(err instanceof Error ? err.message : "Registration failed.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="py-12"><Loading label="Loading tournament…" /></div>;
  if (error || !tournament) {
    return (
      <div className="py-12">
        <ErrorBox message={error ?? "Tournament not found."} onRetry={load} />
        <p className="mt-6 text-center">
          <Link href="/tournaments" className="font-bold text-violet-300">← Back to tournaments</Link>
        </p>
      </div>
    );
  }

  const t = tournament;
  const teams = t.teams ?? [];
  const matches = t.matches ?? [];

  // Group matches by round for the bracket: { 1: [...], 2: [...] }
  const byRound = new Map<number, Match[]>();
  for (const m of matches) {
    const list = byRound.get(m.round) ?? [];
    list.push(m);
    byRound.set(m.round, list);
  }
  const rounds = [...byRound.entries()].sort(([a], [b]) => a - b);

  return (
    <article className="py-12">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-accent">{t.game} · {t.status}</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">{t.title}</h1>

      <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["Prize pool", inr(t.prizePool)],
          ["Entry fee", t.entryFee === 0 ? "Free" : inr(t.entryFee)],
          ["Starts", formatDate(t.startDate)],
          ["Teams", `${teams.length} / ${t.maxTeams}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-surface p-5">
            <dt className="text-sm text-white/50">{label}</dt>
            <dd className="mt-1 text-xl font-black">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Register team */}
      <section aria-labelledby="register-heading" className="mt-10 rounded-2xl border border-accent/40 bg-surface p-6">
        <h2 id="register-heading" className="text-2xl font-black">Register your team</h2>
        <p className="mt-1 text-sm text-white/60">You become the team captain. One team per captain in this tournament.</p>
        <form onSubmit={registerTeam} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="team-name" className="sr-only">Team name</label>
            <input
              id="team-name"
              className="input"
              placeholder="Team name, e.g. Headshot Heroes"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              required
              minLength={2}
              maxLength={40}
            />
          </div>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "Registering…" : "Register team"}
          </button>
        </form>
        {formSuccess && <p role="status" className="mt-4 font-semibold text-emerald-300">{formSuccess}</p>}
        {formError && (
          <p role="alert" className="mt-4 font-semibold text-red-300">
            {formError}{" "}
            {needsLogin && (
              <Link href="/login" className="underline">Log in →</Link>
            )}
          </p>
        )}
      </section>

      {/* Teams */}
      <section aria-labelledby="teams-heading" className="mt-12">
        <h2 id="teams-heading" className="text-2xl font-black">Registered teams</h2>
        {teams.length === 0 ? (
          <div className="mt-4"><Empty message="No teams yet — be the first to register." /></div>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((team) => (
              <li key={team.id} className="rounded-xl border border-white/10 bg-surface px-5 py-4">
                <p className="font-bold">{team.name}</p>
                {team.captain && <p className="text-sm text-white/50">Captain: {team.captain.name}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Bracket / matches */}
      <section aria-labelledby="bracket-heading" className="mt-12 pb-16">
        <h2 id="bracket-heading" className="text-2xl font-black">Bracket</h2>
        {matches.length === 0 ? (
          <div className="mt-4"><Empty message="Matches will appear here once the bracket is generated." /></div>
        ) : (
          rounds.map(([round, roundMatches]) => (
            <div key={round} className="mt-6">
              <h3 className="text-sm font-extrabold uppercase tracking-[0.25em] text-accent">Round {round}</h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {roundMatches.map((m) => (
                  <li key={m.id} className="rounded-xl border border-white/10 bg-surface px-5 py-4">
                    <p className="flex items-center justify-between font-bold">
                      <span>{m.teamA?.name ?? "TBD"}</span>
                      <span aria-label={`score ${m.scoreA} to ${m.scoreB}`} className="text-accent">
                        {m.scoreA} – {m.scoreB}
                      </span>
                      <span>{m.teamB?.name ?? "TBD"}</span>
                    </p>
                    <p className="mt-1 text-sm text-white/50">
                      {m.status}
                      {m.winner ? ` · Winner: ${m.winner.name}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </article>
  );
}
