"use client";

// Top navigation. On mount it asks the API "who am I?" (/auth/me):
// if logged in it shows the user's name + Logout, else a Login link.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, type User } from "@/lib/api";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/tournaments", label: "Tournaments" },
  { href: "/booking", label: "Booking" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/admin", label: "Admin" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Re-check login state whenever the route changes (e.g. right
  // after logging in we land on /dashboard and the name appears).
  useEffect(() => {
    let cancelled = false;
    api<{ user: User }>("/api/auth/me")
      .then((d) => !cancelled && setUser(d.user))
      .catch(() => !cancelled && setUser(null)); // 401 = simply not logged in
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      // Even if the call fails, clear local state and go home.
    }
    setUser(null);
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  const linkClass = (href: string) =>
    `rounded-full px-3 py-2 text-sm font-semibold transition hover:text-white ${
      pathname === href ? "bg-accent/20 text-violet-300" : "text-white/70"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/90 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="text-xl font-black tracking-tight" aria-label="Arena X home">
          ARENA<span className="text-accent"> X</span>
        </Link>

        {/* Desktop links */}
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className={linkClass(l.href)} aria-current={pathname === l.href ? "page" : undefined}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <>
              <span className="text-sm font-semibold text-white/80">Hi, {user.name}</span>
              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-accent px-4 py-2 text-sm font-bold text-violet-300 transition hover:bg-accent hover:text-white"
              >
                Logout
              </button>
            </>
          ) : (
            <Link href="/login" className="rounded-full bg-accent px-4 py-2 text-sm font-bold text-white transition hover:bg-accentDark">
              Login
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          className="rounded-lg border border-white/15 px-3 py-2 text-sm font-bold lg:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
      </nav>

      {menuOpen && (
        <div id="mobile-menu" className="border-t border-white/10 px-4 py-3 lg:hidden">
          <ul className="space-y-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={`${linkClass(l.href)} block`} onClick={() => setMenuOpen(false)}>
                  {l.label}
                </Link>
              </li>
            ))}
            <li className="pt-2">
              {user ? (
                <button type="button" onClick={logout} className="w-full rounded-full border border-accent px-4 py-2 text-sm font-bold text-violet-300">
                  Logout ({user.name})
                </button>
              ) : (
                <Link href="/login" className="block rounded-full bg-accent px-4 py-2 text-center text-sm font-bold text-white" onClick={() => setMenuOpen(false)}>
                  Login
                </Link>
              )}
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
