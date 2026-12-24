"use client";

// Login form. On success the API sets an httpOnly cookie and we
// redirect to the dashboard. Errors from the API are shown as-is.
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, jsonBody } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api("/api/auth/login", { method: "POST", ...jsonBody({ email, password }) });
      router.push("/dashboard");
      router.refresh(); // so the navbar picks up the new login
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-md py-16" aria-labelledby="login-heading">
      <p className="text-center text-xs font-extrabold uppercase tracking-[0.3em] text-accent">Welcome back</p>
      <h1 id="login-heading" className="mt-2 text-center text-4xl font-black">Log in</h1>

      <form onSubmit={submit} className="mt-8 rounded-3xl border border-white/10 bg-surface p-6">
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="mt-4">
          <label htmlFor="password" className="label">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            className="input"
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && <p role="alert" className="mt-4 font-semibold text-red-300">{error}</p>}

        <button type="submit" disabled={busy} className="btn-primary mt-6 w-full shadow-glow">
          {busy ? "Logging in…" : "Log in"}
        </button>
      </form>

      <p className="mt-5 text-center text-white/60">
        New to Arena X?{" "}
        <Link href="/register" className="font-bold text-violet-300 hover:text-white">Create an account</Link>
      </p>
    </section>
  );
}
