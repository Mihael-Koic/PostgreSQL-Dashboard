import type { Metadata } from "next";
import { Database, ShieldCheck } from "lucide-react";
import LoginForm, {
  LoginFooter,
  LoginLanguageToggle,
  LoginNotice,
  LoginSetupGuideLink,
  LoginSubtitle,
} from "./login-form";

export const metadata: Metadata = {
  title: "Log in",
};

export default function LoginPage() {
  const ssl =
    process.env.PGSSLMODE === "require"
      ? "require"
      : process.env.PGSSLMODE === "disable"
        ? "disable"
        : "prefer";

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 py-10 text-[var(--fg)]">
      <main className="w-full max-w-md">
        <div className="mb-7 flex items-center justify-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)]">
            <Database size={22} className="text-[var(--accent-contrast)]" />
          </div>
          <div>
            <div className="text-base font-semibold">PostgreSQL Manager</div>
            <div className="text-xs text-[var(--muted)]">
              <LoginSubtitle />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--panel)] p-6 shadow-2xl">
          <div className="mb-5 flex items-center gap-2 rounded-md border border-[var(--accent)]/20 bg-[var(--accent)]/10 px-3 py-2.5 text-[11px] text-[var(--accent-soft)]">
            <ShieldCheck size={14} />
            <LoginNotice />
          </div>

          <LoginForm
            defaults={{
              host: process.env.PGHOST || "localhost",
              port: process.env.PGPORT || "5432",
              database: process.env.PGDATABASE || "postgres",
              user: process.env.PGUSER || "postgres",
              ssl,
            }}
          />
        </div>

        <p className="mt-4 text-center text-xs text-[var(--muted)]">
          <LoginSetupGuideLink />
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-1 text-[11px] text-[var(--muted-3)]">
          <LoginFooter />
          <span aria-hidden="true">·</span>
          <LoginLanguageToggle />
        </div>
      </main>
    </div>
  );
}
