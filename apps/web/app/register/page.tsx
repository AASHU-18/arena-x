"use client";

// Register form. On success the API logs the new user in (cookie)
// and we redirect to the dashboard.
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, jsonBody } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api("/api/auth/register", {
        method: "POST",
        ...jsonBody({ name: name.trim(), email, password }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-md py-16" aria-labelledby="register-heading">
      <p className="text-center text-xs font-extrabold uppercase tracking-[0.3em] text-accent">Join Arena X</p>
      <h1 id="register-heading" className="mt-2 text-center text-4xl font-black">Create account</h1>

      <form onSubmit={submit} className="mt-8 rounded-3xl border border-white/10 bg-surface p-6">
        <div>
          <label htmlFor="name" className="label">Name</label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            className="input"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="mt-4">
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
            autoComplete="new-password"
            required
            minLength={6}
            className="input"
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && <p role="alert" className="mt-4 font-semibold text-red-300">{error}</p>}

        <button type="submit" disabled={busy} className="btn-primary mt-6 w-full shadow-glow">
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-center text-white/60">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-violet-300 hover:text-white">Log in</Link>
      </p>
    </section>
  );
}
