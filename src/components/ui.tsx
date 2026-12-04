"use client";

import { useEffect, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, X, type LucideIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border border-[var(--border)] bg-[var(--panel)] ${className}`}
    >
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        {description && (
          <p className="mt-1 text-xs text-[var(--muted)]">{description}</p>
        )}
      </div>
      {actions}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  accent,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon: LucideIcon;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--muted-2)]">{label}</span>
        <Icon size={17} className={accent ?? "text-[var(--muted-3)]"} />
      </div>

      <div className="mt-5 text-3xl font-semibold tracking-tight">{value}</div>

      {detail && <div className="mt-2 text-[11px] text-[var(--muted-3)]">{detail}</div>}
    </div>
  );
}

type AlertTone = "error" | "success" | "info" | "warning";

const alertStyles: Record<AlertTone, { wrapper: string; icon: LucideIcon }> = {
  error: {
    wrapper: "border-red-500/20 bg-red-500/10 text-red-400",
    icon: AlertCircle,
  },
  success: {
    wrapper: "border-[var(--accent)]/20 bg-[var(--accent)]/10 text-[var(--accent)]",
    icon: CheckCircle2,
  },
  info: {
    wrapper: "border-sky-500/20 bg-sky-500/10 text-sky-300",
    icon: Info,
  },
  warning: {
    wrapper: "border-amber-500/20 bg-amber-500/10 text-amber-300",
    icon: AlertCircle,
  },
};

export function Alert({
  tone = "info",
  children,
  onClose,
}: {
  tone?: AlertTone;
  children: ReactNode;
  onClose?: () => void;
}) {
  const { t } = useI18n();
  const style = alertStyles[tone];
  const Icon = style.icon;

  return (
    <div
      className={`mb-5 flex items-start gap-3 rounded-lg border p-4 text-sm ${style.wrapper}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 break-words">{children}</div>

      {onClose && (
        <button onClick={onClose} aria-label={t("Dismiss")} className="shrink-0">
          <X size={16} />
        </button>
      )}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "green" | "red" | "amber" | "blue";
}) {
  const styles = {
    neutral: "border-[var(--border-2)] text-[var(--muted-2)]",
    green: "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]",
    red: "border-red-500/30 bg-red-500/10 text-red-400",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    blue: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-medium ${styles[tone]}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon && <Icon size={28} className="mb-3 text-[var(--muted-3)]" />}
      <p className="text-sm font-medium text-[var(--text-2)]">{title}</p>
      {description && (
        <p className="mt-1 max-w-md text-xs text-[var(--muted)]">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  title,
  description,
  onClose,
  children,
  footer,
  maxWidth = "max-w-md",
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
}) {
  const { t } = useI18n();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`max-h-[88vh] w-full ${maxWidth} overflow-y-auto rounded-xl border border-[var(--border-2)] bg-[var(--panel)] shadow-2xl`}
      >
        <div className="flex items-start justify-between border-b border-[var(--border)] p-5">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {description && (
              <p className="mt-1 text-xs text-[var(--muted)]">{description}</p>
            )}
          </div>

          <button
            onClick={onClose}
            aria-label={t("Close dialog")}
            className="text-[var(--muted)] transition hover:text-[var(--fg-strong)]"
          >
            <X size={19} />
          </button>
        </div>

        <div className="p-5">{children}</div>

        {footer && (
          <div className="flex justify-end gap-3 border-t border-[var(--border)] p-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 4, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr key={rowIndex}>
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <td key={columnIndex} className="px-5 py-4">
              <div className="h-3 w-full max-w-[160px] animate-pulse rounded bg-[var(--border)]" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
