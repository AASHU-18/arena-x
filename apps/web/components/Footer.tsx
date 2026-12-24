import Link from "next/link";

// Simple footer with the main links repeated for convenience.
export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="font-black">
          ARENA<span className="text-accent"> X</span>
          <span className="ml-3 text-sm font-normal text-white/50">Book. Play. Compete.</span>
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-4 text-sm font-semibold text-white/60">
            <li><Link className="hover:text-white" href="/tournaments">Tournaments</Link></li>
            <li><Link className="hover:text-white" href="/booking">Book a station</Link></li>
            <li><Link className="hover:text-white" href="/leaderboard">Leaderboard</Link></li>
            <li><Link className="hover:text-white" href="/login">Login</Link></li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
