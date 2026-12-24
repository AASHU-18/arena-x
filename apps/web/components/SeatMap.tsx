"use client";

// Seat map: stations laid out by their row/column from the database,
// like seats in the café. Booked or under-maintenance seats are
// disabled buttons, so keyboard and screen-reader users get the
// same information as sighted users.
import { isSlotBooked, inr, type Station } from "@/lib/api";

interface Props {
  stations: Station[];
  startTime: string; // selected slot, e.g. "18:00"
  selectedId: string | null;
  onSelect: (station: Station) => void;
}

export default function SeatMap({ stations, startTime, selectedId, onSelect }: Props) {
  // Group stations into rows, each row sorted left-to-right by column.
  const rows = new Map<number, Station[]>();
  for (const s of stations) {
    const list = rows.get(s.row) ?? [];
    list.push(s);
    rows.set(s.row, list);
  }
  const sortedRows = [...rows.entries()]
    .sort(([a], [b]) => a - b)
    .map(([row, list]) => ({ row, list: list.sort((a, b) => a.column - b.column) }));

  return (
    <div>
      {/* Legend */}
      <ul className="mb-5 flex flex-wrap gap-4 text-sm text-white/60" aria-label="Seat legend">
        <li className="flex items-center gap-2">
          <span className="h-3 w-3 rounded bg-surface2 ring-1 ring-white/30" aria-hidden="true" /> Available
        </li>
        <li className="flex items-center gap-2">
          <span className="h-3 w-3 rounded bg-accent" aria-hidden="true" /> Your pick
        </li>
        <li className="flex items-center gap-2">
          <span className="h-3 w-3 rounded bg-white/10" aria-hidden="true" /> Booked / maintenance
        </li>
      </ul>

      <div className="space-y-4" role="group" aria-label={`Stations for the ${startTime} slot`}>
        {sortedRows.map(({ row, list }) => (
          <div key={row} className="flex flex-wrap items-stretch gap-3">
            <span className="flex w-14 items-center text-xs font-bold uppercase tracking-wider text-white/40">
              Row {row}
            </span>
            {list.map((s) => {
              const booked = isSlotBooked(s, startTime);
              const unavailable = booked || s.status !== "ACTIVE";
              const selected = s.id === selectedId;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={unavailable}
                  onClick={() => onSelect(s)}
                  aria-pressed={selected}
                  aria-label={`${s.name}, ${s.type}, ${inr(s.pricePerHour)} per hour${
                    booked ? ", already booked for this slot" : s.status !== "ACTIVE" ? ", under maintenance" : ""
                  }`}
                  className={`min-w-[104px] flex-1 rounded-xl border px-3 py-3 text-left transition sm:flex-none ${
                    selected
                      ? "border-accent bg-accent text-white shadow-glow"
                      : unavailable
                        ? "cursor-not-allowed border-white/5 bg-white/5 text-white/30"
                        : "border-white/15 bg-surface2 hover:border-accent/70"
                  }`}
                >
                  <span className="block font-black">{s.name}</span>
                  <span className={`block text-xs ${selected ? "text-white/85" : "text-white/50"}`}>
                    {s.type} · {inr(s.pricePerHour)}/hr
                  </span>
                  <span className="mt-1 block text-xs font-semibold">
                    {booked ? "Booked" : s.status !== "ACTIVE" ? "Maintenance" : selected ? "Selected" : "Available"}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
