"use client";

// Admin panel: stats, tournament + station management, users list,
// and match-score updates. The API enforces admin rights — this page
// just shows clear 401 (log in) / 403 (not an admin) states.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ApiError,
  api,
  formatDate,
  inr,
  jsonBody,
  type AdminStats,
  type Station,
  type Tournament,
  type User,
} from "@/lib/api";
import SectionHeading from "@/components/SectionHeading";
import StatCard from "@/components/StatCard";
import { Empty, ErrorBox, Loading } from "@/components/States";

export default function AdminPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authState, setAuthState] = useState<401 | 403 | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAuthState(null);
    try {
      // Stats first: it tells us if we are allowed in at all.
      const statsRes = await api<{ stats: AdminStats }>("/api/admin/stats");
      setStats(statsRes.stats);
      const [t, s, u] = await Promise.all([
        api<{ tournaments: Tournament[] }>("/api/tournaments"),
        api<{ stations: Station[] }>("/api/stations"),
        api<{ users: User[] }>("/api/admin/users"),
      ]);
      setTournaments(t.tournaments);
      setStations(s.stations);
      setUsers(u.users);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setAuthState(e.status);
      else setError(e instanceof Error ? e.message : "Could not load the admin panel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Run an admin action, show its result, then refresh everything.
  async function act(action: () => Promise<unknown>, success: string) {
    setNotice(null);
    try {
      await action();
      setNotice(success);
      load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Action failed.");
    }
  }

  if (loading) return <div className="py-12"><Loading label="Loading admin panel…" /></div>;

  if (authState) {
    return (
      <section className="mx-auto max-w-md py-20 text-center" aria-labelledby="admin-auth-heading">
        <h1 id="admin-auth-heading" className="text-3xl font-black">
          {authState === 401 ? "Log in required" : "Admins only"}
        </h1>
        <p className="mt-3 text-white/60">
          {authState === 401
            ? "You need to log in with an admin account to open this page."
            : "Your account does not have admin access. Ask an Arena X admin if you think this is a mistake."}
        </p>
        {authState === 401 && <Link href="/login" className="btn-primary mt-6 shadow-glow">Log in</Link>}
      </section>
    );
  }

  if (error || !stats) {
    return <div className="py-12"><ErrorBox message={error ?? "Admin panel unavailable."} onRetry={load} /></div>;
  }

  return (
    <section className="py-12" aria-labelledby="admin-heading">
      <SectionHeading kicker="Admin" title="Control room" sub="Manage tournaments, stations, users and match scores." />

      {notice && (
        <p role="status" className="mb-6 rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 font-semibold text-violet-200">
          {notice}
        </p>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Users" value={String(stats.users)} />
        <StatCard label="Stations" value={String(stats.stations)} />
        <StatCard label="Tournaments" value={String(stats.tournaments)} />
        <StatCard label="Bookings" value={String(stats.bookings)} />
        <StatCard label="Revenue" value={inr(stats.revenue)} />
      </div>

      <CreateTournamentForm
        onCreate={(body) =>
          act(() => api("/api/admin/tournaments", { method: "POST", ...jsonBody(body) }), "Tournament created.")
        }
      />

      {/* Tournament list + delete */}
      <h2 className="mt-12 text-2xl font-black">Tournaments</h2>
      {tournaments.length === 0 ? (
        <div className="mt-4"><Empty message="No tournaments yet — create the first one above." /></div>
      ) : (
        <ul className="mt-4 space-y-3">
          {tournaments.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface px-5 py-4">
              <div>
                <p className="font-bold">{t.title}</p>
                <p className="text-sm text-white/55">
                  {t.game} · {t.status} · {inr(t.prizePool)} · starts {formatDate(t.startDate)}
                </p>
              </div>
              <button
                type="button"
                className="rounded-full border border-red-400/60 px-4 py-2 text-sm font-bold text-red-300 transition hover:bg-red-500/15"
                aria-label={`Delete tournament ${t.title}`}
                onClick={() => {
                  if (window.confirm(`Delete tournament “${t.title}”?`)) {
                    act(() => api(`/api/admin/tournaments/${t.id}`, { method: "DELETE" }), "Tournament deleted.");
                  }
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <CreateStationForm
        onCreate={(body) =>
          act(() => api("/api/admin/stations", { method: "POST", ...jsonBody(body) }), "Station created.")
        }
      />

      {/* Station list + delete */}
      <h2 className="mt-12 text-2xl font-black">Stations</h2>
      {stations.length === 0 ? (
        <div className="mt-4"><Empty message="No stations yet — add the first one above." /></div>
      ) : (
        <ul className="mt-4 space-y-3">
          {stations.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface px-5 py-4">
              <div>
                <p className="font-bold">{s.name} · {s.type}</p>
                <p className="text-sm text-white/55">
                  {s.specs} · {inr(s.pricePerHour)}/hr · row {s.row}, column {s.column} · {s.status}
                </p>
              </div>
              <button
                type="button"
                className="rounded-full border border-red-400/60 px-4 py-2 text-sm font-bold text-red-300 transition hover:bg-red-500/15"
                aria-label={`Delete station ${s.name}`}
                onClick={() => {
                  if (window.confirm(`Delete station “${s.name}”?`)) {
                    act(() => api(`/api/admin/stations/${s.id}`, { method: "DELETE" }), "Station deleted.");
                  }
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      <ScoreForm
        onSubmit={(matchId, body) =>
          act(
            () => api(`/api/admin/matches/${matchId}/score`, { method: "PATCH", ...jsonBody(body) }),
            "Match score updated. Leaderboard refreshes live for viewers.",
          )
        }
      />

      {/* Users */}
      <h2 className="mt-12 text-2xl font-black">Users</h2>
      {users.length === 0 ? (
        <div className="mt-4 pb-16"><Empty message="No users yet." /></div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface">
          <table className="w-full min-w-[480px] text-left">
            <caption className="sr-only">Registered users</caption>
            <thead>
              <tr className="border-b border-white/10 text-sm uppercase tracking-wider text-white/50">
                <th scope="col" className="px-5 py-4">Name</th>
                <th scope="col" className="px-5 py-4">Email</th>
                <th scope="col" className="px-5 py-4">Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-white/5 last:border-0">
                  <td className="px-5 py-3 font-bold">{u.name}</td>
                  <td className="px-5 py-3 text-white/70">{u.email}</td>
                  <td className="px-5 py-3"><span className="rounded-full bg-accent/20 px-3 py-1 text-xs font-bold text-violet-300">{u.role ?? "PLAYER"}</span></td>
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

// ---------- Forms (kept in this file: admin-only, no reuse elsewhere) ----------

function CreateTournamentForm({ onCreate }: { onCreate: (body: Record<string, unknown>) => void }) {
  const [title, setTitle] = useState("");
  const [game, setGame] = useState("BGMI");
  const [prizePool, setPrizePool] = useState(10000);
  const [entryFee, setEntryFee] = useState(0);
  const [startDate, setStartDate] = useState("");
  const [maxTeams, setMaxTeams] = useState(16);
  const [status, setStatus] = useState("UPCOMING");

  function submit(e: FormEvent) {
    e.preventDefault();
    onCreate({
      title: title.trim(),
      game,
      prizePool,
      entryFee,
      startDate: new Date(startDate).toISOString(),
      maxTeams,
      status,
    });
    setTitle("");
  }

  return (
    <form onSubmit={submit} className="mt-12 rounded-3xl border border-white/10 bg-surface p-6" aria-labelledby="create-tournament-heading">
      <h2 id="create-tournament-heading" className="text-2xl font-black">Create tournament</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="t-title" className="label">Title</label>
          <input id="t-title" className="input" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="BGMI Weekend Clash" />
        </div>
        <div>
          <label htmlFor="t-game" className="label">Game</label>
          <input id="t-game" className="input" required value={game} onChange={(e) => setGame(e.target.value)} />
        </div>
        <div>
          <label htmlFor="t-status" className="label">Status</label>
          <select id="t-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="UPCOMING">UPCOMING</option>
            <option value="LIVE">LIVE</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </div>
        <div>
          <label htmlFor="t-prize" className="label">Prize pool (₹)</label>
          <input id="t-prize" type="number" min={0} className="input" required value={prizePool} onChange={(e) => setPrizePool(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="t-fee" className="label">Entry fee (₹)</label>
          <input id="t-fee" type="number" min={0} className="input" required value={entryFee} onChange={(e) => setEntryFee(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="t-max" className="label">Max teams</label>
          <input id="t-max" type="number" min={2} className="input" required value={maxTeams} onChange={(e) => setMaxTeams(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="t-start" className="label">Start date &amp; time</label>
          <input id="t-start" type="datetime-local" className="input [color-scheme:dark]" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
      </div>
      <button type="submit" className="btn-primary mt-6">Create tournament</button>
    </form>
  );
}

function CreateStationForm({ onCreate }: { onCreate: (body: Record<string, unknown>) => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState("PC");
  const [specs, setSpecs] = useState("");
  const [pricePerHour, setPricePerHour] = useState(100);
  const [row, setRow] = useState(1);
  const [column, setColumn] = useState(1);
  const [status, setStatus] = useState("ACTIVE");

  function submit(e: FormEvent) {
    e.preventDefault();
    onCreate({ name: name.trim(), type, specs: specs.trim(), pricePerHour, row, column, status });
    setName("");
    setSpecs("");
  }

  return (
    <form onSubmit={submit} className="mt-12 rounded-3xl border border-white/10 bg-surface p-6" aria-labelledby="create-station-heading">
      <h2 id="create-station-heading" className="text-2xl font-black">Add station</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="s-name" className="label">Name</label>
          <input id="s-name" className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="PC-01" />
        </div>
        <div>
          <label htmlFor="s-type" className="label">Type</label>
          <select id="s-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="PC">PC</option>
            <option value="PS5">PS5</option>
            <option value="XBOX">XBOX</option>
          </select>
        </div>
        <div>
          <label htmlFor="s-status" className="label">Status</label>
          <select id="s-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="ACTIVE">ACTIVE</option>
            <option value="MAINTENANCE">MAINTENANCE</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="s-specs" className="label">Specs</label>
          <input id="s-specs" className="input" required value={specs} onChange={(e) => setSpecs(e.target.value)} placeholder="RTX 4060, 240Hz monitor" />
        </div>
        <div>
          <label htmlFor="s-price" className="label">Price per hour (₹)</label>
          <input id="s-price" type="number" min={0} className="input" required value={pricePerHour} onChange={(e) => setPricePerHour(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="s-row" className="label">Seat-map row</label>
          <input id="s-row" type="number" min={1} className="input" required value={row} onChange={(e) => setRow(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="s-column" className="label">Seat-map column</label>
          <input id="s-column" type="number" min={1} className="input" required value={column} onChange={(e) => setColumn(Number(e.target.value))} />
        </div>
      </div>
      <button type="submit" className="btn-primary mt-6">Add station</button>
    </form>
  );
}

function ScoreForm({
  onSubmit,
}: {
  onSubmit: (matchId: string, body: Record<string, unknown>) => void;
}) {
  const [matchId, setMatchId] = useState("");
  const [scoreA, setScoreA] = useState(0);
  const [scoreB, setScoreB] = useState(0);
  const [status, setStatus] = useState("COMPLETED");
  const [winnerId, setWinnerId] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit(matchId.trim(), {
      scoreA,
      scoreB,
      status,
      ...(winnerId.trim() ? { winnerId: winnerId.trim() } : {}),
    });
  }

  return (
    <form onSubmit={submit} className="mt-12 rounded-3xl border border-accent/40 bg-surface p-6" aria-labelledby="score-heading">
      <h2 id="score-heading" className="text-2xl font-black">Update match score</h2>
      <p className="mt-1 text-sm text-white/60">
        Paste the match ID from the tournament bracket. Viewers see the leaderboard update live.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2">
          <label htmlFor="m-id" className="label">Match ID</label>
          <input id="m-id" className="input" required value={matchId} onChange={(e) => setMatchId(e.target.value)} placeholder="Match ID" />
        </div>
        <div>
          <label htmlFor="m-status" className="label">Status</label>
          <select id="m-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="SCHEDULED">SCHEDULED</option>
            <option value="LIVE">LIVE</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </div>
        <div>
          <label htmlFor="m-score-a" className="label">Team A score</label>
          <input id="m-score-a" type="number" min={0} className="input" required value={scoreA} onChange={(e) => setScoreA(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="m-score-b" className="label">Team B score</label>
          <input id="m-score-b" type="number" min={0} className="input" required value={scoreB} onChange={(e) => setScoreB(Number(e.target.value))} />
        </div>
        <div>
          <label htmlFor="m-winner" className="label">Winner team ID (optional)</label>
          <input id="m-winner" className="input" value={winnerId} onChange={(e) => setWinnerId(e.target.value)} placeholder="Leave blank if undecided" />
        </div>
      </div>
      <button type="submit" className="btn-primary mt-6">Update score</button>
    </form>
  );
}
