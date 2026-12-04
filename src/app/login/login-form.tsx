"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Database, Eye, EyeOff, Loader2, Lock, Server } from "lucide-react";

type Props = {
  defaults: {
    host: string;
    port: string;
    database: string;
    user: string;
    ssl: "disable" | "prefer" | "require";
  };
};

export default function LoginForm({ defaults }: Props) {
  const router = useRouter();
  const [host, setHost] = useState(defaults.host);
  const [port, setPort] = useState(defaults.port);
  const [database, setDatabase] = useState(defaults.database);
  const [user, setUser] = useState(defaults.user);
  const [password, setPassword] = useState("");
  const [ssl, setSsl] = useState(defaults.ssl);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host,
          port: Number(port),
          database,
          user,
          password,
          ssl,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Login failed.");
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-2 flex items-center gap-2 text-xs font-medium text-[var(--text-2)]">
            <Server size={13} /> Host
          </span>
          <input
            value={host}
            onChange={(event) => setHost(event.target.value)}
            autoComplete="off"
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]/60"
            placeholder="localhost or db.example.com"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-medium text-[var(--text-2)]">
            Port
          </span>
          <input
            value={port}
            inputMode="numeric"
            onChange={(event) => setPort(event.target.value)}
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]/60"
          />
        </label>

        <label className="block">
          <span className="mb-2 flex items-center gap-2 text-xs font-medium text-[var(--text-2)]">
            <Database size={13} /> Database
          </span>
          <input
            value={database}
            onChange={(event) => setDatabase(event.target.value)}
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]/60"
            placeholder="postgres"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-medium text-[var(--text-2)]">
            User
          </span>
          <input
            value={user}
            onChange={(event) => setUser(event.target.value)}
            autoComplete="username"
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]/60"
            placeholder="postgres"
          />
        </label>

        <label className="block">
          <span className="mb-2 flex items-center gap-2 text-xs font-medium text-[var(--text-2)]">
            <Lock size={13} /> Password
          </span>
          <div className="relative">
            <input
              value={password}
              type={showPassword ? "text" : "password"}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 pr-10 text-sm outline-none focus:border-[var(--accent)]/60"
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--fg-strong)]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-2 block text-xs font-medium text-[var(--text-2)]">
            SSL mode
          </span>
          <select
            value={ssl}
            onChange={(event) =>
              setSsl(event.target.value as "disable" | "prefer" | "require")
            }
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]/60"
          >
            <option value="prefer">Prefer (use SSL when available)</option>
            <option value="require">Require SSL</option>
            <option value="disable">Disable SSL</option>
          </select>
        </label>
      </div>

      {error && (
        <p className="rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-xs text-red-400">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 size={15} className="animate-spin" /> Connecting...
          </>
        ) : (
          "Connect to database"
        )}
      </button>

      <p className="text-center text-[11px] leading-relaxed text-[var(--muted-3)]">
        Your credentials are encrypted in an HTTP-only session cookie and used
        only to connect to your PostgreSQL server. They are never stored in the
        browser.
      </p>
    </form>
  );
}
