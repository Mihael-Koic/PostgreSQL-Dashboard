"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Database,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  Lock,
  Server,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

type Props = {
  defaults: {
    host: string;
    port: string;
    database: string;
    user: string;
    ssl: "disable" | "prefer" | "require";
  };
};

export function LoginSubtitle() {
  const { t } = useI18n();
  return <>{t("Connect to your server to continue")}</>;
}

export function LoginNotice() {
  const { t } = useI18n();
  return <>{t("Administrator login — use your PostgreSQL role credentials.")}</>;
}

export function LoginFooter() {
  const { t } = useI18n();
  return <>{t("Self-hosted · Your data stays on your server")}</>;
}

export function LoginLanguageToggle() {
  const { locale, setLocale, t } = useI18n();
  const nextLocale = locale === "en" ? "hr" : "en";

  return (
    <button
      type="button"
      onClick={() => setLocale(nextLocale)}
      aria-label={t(locale === "en" ? "Switch to Croatian" : "Switch to English")}
      className="rounded px-1.5 py-1 text-[11px] font-medium text-[var(--muted)] transition hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      {nextLocale.toUpperCase()}
    </button>
  );
}

export function LoginSetupGuideLink() {
  const { t } = useI18n();
  return (
    <Link
      href="/setup-guide"
      className="font-medium text-[var(--accent)] underline decoration-[var(--accent)]/40 underline-offset-4 hover:decoration-[var(--accent)]"
    >
      {t("New to PostgreSQL? Follow the setup guide.")}
    </Link>
  );
}

export function DemoButton() {
  const router = useRouter();
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function startDemo() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/demo", { method: "POST" });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not start the demo."));
      }

      setLoading(false);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not start the demo."));
      setLoading(false);
    }
  }

  return (
    <div className="mt-4 border-t border-[var(--border)] pt-4">
      <p className="text-center text-xs font-medium text-[var(--text-2)]">
        {t("Want to explore before connecting?")}
      </p>
      <button
        type="button"
        onClick={startDemo}
        disabled={loading}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--text-2)] transition hover:border-[var(--accent)]/50 hover:text-[var(--accent)] disabled:opacity-60"
      >
        {loading ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <FlaskConical size={15} />
        )}
        {loading ? t("Starting demo...") : t("Try demo")}
      </button>
      <p className="mt-2 text-center text-[11px] text-[var(--muted-3)]">
        {t("Interactive sample data")}
      </p>
      {error && (
        <p role="alert" className="mt-1 text-[11px] text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export default function LoginForm({ defaults }: Props) {
  const router = useRouter();
  const { t } = useI18n();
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
        throw new Error(result.error || t("Login failed."));
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Login failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-2 flex items-center gap-2 text-xs font-medium text-[var(--text-2)]">
            <Server size={13} /> {t("Host")}
          </span>
          <input
            value={host}
            onChange={(event) => setHost(event.target.value)}
            autoComplete="off"
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]/60"
            placeholder={t("localhost or db.example.com")}
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-xs font-medium text-[var(--text-2)]">
            {t("Port")}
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
            <Database size={13} /> {t("Database")}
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
            {t("User")}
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
            <Lock size={13} /> {t("Password")}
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
              aria-label={showPassword ? t("Hide password") : t("Show password")}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-2 block text-xs font-medium text-[var(--text-2)]">
            {t("SSL mode")}
          </span>
          <select
            value={ssl}
            onChange={(event) =>
              setSsl(event.target.value as "disable" | "prefer" | "require")
            }
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]/60"
          >
            <option value="prefer">{t("Prefer (use SSL when available)")}</option>
            <option value="require">{t("Require SSL")}</option>
            <option value="disable">{t("Disable SSL")}</option>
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
            <Loader2 size={15} className="animate-spin" /> {t("Connecting...")}
          </>
        ) : (
          t("Connect to database")
        )}
      </button>

      <DemoButton />

      <p className="text-center text-[11px] leading-relaxed text-[var(--muted-3)]">
        {t("Your credentials are encrypted in an HTTP-only session cookie and used only to connect to your PostgreSQL server. They are never stored in the browser.")}
      </p>
    </form>
  );
}
