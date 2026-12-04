"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Database,
  FileWarning,
  HardDrive,
  KeyRound,
  Lock,
  LockOpen,
  Puzzle,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import {
  Alert,
  Badge,
  EmptyState,
  PageHeader,
  Panel,
  PanelHeader,
  StatCard,
  TableSkeleton,
} from "@/components/ui";
import { useI18n } from "@/lib/i18n";

type SecurityResponse = {
  success: boolean;
  error?: string;
  settings: {
    database: string;
    currentUser: string;
    version: string;
    serverVersion: string;
    ssl: string | null;
    passwordEncryption: string | null;
    maxConnections: number;
    logConnections: string | null;
    logDisconnections: string | null;
    logStatement: string | null;
    dataDirectory: string | null;
  };
  connection: {
    ssl: boolean;
    tlsVersion: string | null;
    tlsCipher: string | null;
    tlsBits: number | null;
  };
  activity: {
    total: number;
    active: number;
    idle: number;
    idle_in_transaction: number;
  };
  roles: {
    total: number;
    superusers: number;
    login_roles: number;
    create_role: number;
    create_db: number;
    bypass_rls: number;
  };
  tables: {
    schema: string;
    name: string;
    rls_enabled: boolean;
    force_rls: boolean;
    policies: number;
  }[];
  hbaRules: {
    rule_number: number | null;
    type: string | null;
    database: string[] | string | null;
    user_name: string[] | string | null;
    address: string | null;
    auth_method: string | null;
    error: string | null;
  }[];
  hbaError: string | null;
  extensions: { name: string; version: string }[];
};

function joinList(value: string[] | string | null) {
  if (!value) return "all";

  return Array.isArray(value) ? value.join(", ") : value;
}

function enabled(value: string | null) {
  return value === "on" || value === "true" || value === "1";
}

export default function SecurityPage() {
  const { t } = useI18n();
  const [data, setData] = useState<SecurityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadSecurity = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch("/api/security", { cache: "no-store" });
      const result = (await response.json()) as SecurityResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not load security information."));
      }

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? t(err.message)
          : t("Could not load security information."),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const rlsTables = data?.tables.filter((table) => table.rls_enabled) ?? [];
  const unprotectedTables = data?.tables.filter((table) => !table.rls_enabled) ?? [];

  return (
    <AppShell>
      <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
        <PageHeader
          title={t("Security")}
          description={t("Encryption, authentication, row-level security and installed extensions.")}
          actions={
            <button
              onClick={() => loadSecurity(true)}
              disabled={loading || refreshing}
              className="flex items-center gap-2 rounded-md border border-[var(--border-4)] px-3 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--panel-2)] disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
              {t("Refresh")}
            </button>
          }
        />

        {error && (
          <Alert tone="error" onClose={() => setError("")}>
            {error}
          </Alert>
        )}

        {data && (
          <>
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label={t("Connection encryption")}
                value={loading ? "..." : data.connection.ssl ? "TLS" : t("Plain")}
                detail={
                  data.connection.ssl
                    ? `${data.connection.tlsVersion ?? "TLS"}${
                        data.connection.tlsBits
                          ? ` · ${data.connection.tlsBits} bits`
                          : ""
                      }`
                    : t("Traffic is not encrypted")
                }
                icon={data.connection.ssl ? Lock : LockOpen}
                accent={
                  data.connection.ssl ? "text-[var(--accent)]" : "text-amber-400"
                }
              />
              <StatCard
                label={t("Superusers")}
                value={loading ? "..." : data.roles.superusers}
                detail={t("{count} non-system roles", { count: data.roles.total })}
                icon={ShieldAlert}
                accent={
                  data.roles.superusers > 0 ? "text-amber-400" : "text-[var(--accent)]"
                }
              />
              <StatCard
                label={t("Tables with RLS")}
                value={loading ? "..." : rlsTables.length}
                detail={t("{count} without row-level security", { count: unprotectedTables.length })}
                icon={ShieldCheck}
              />
              <StatCard
                label={t("Active connections")}
                value={loading ? "..." : data.activity.active}
                detail={t("{used} of {max} used", { used: data.activity.total, max: data.settings.maxConnections })}
                icon={Activity}
              />
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <Panel>
                <PanelHeader
                  title={t("Connection")}
                  description={t("How this dashboard is connected and what the server enforces.")}
                  actions={
                    <Badge tone={data.connection.ssl ? "green" : "amber"}>
                      {data.connection.ssl ? t("Encrypted") : t("Unencrypted")}
                    </Badge>
                  }
                />

                <div className="divide-y divide-[var(--border-5)]">
                  {[
                    {
                      label: t("Server version"),
                      value: data.settings.serverVersion,
                      icon: Server,
                    },
                    {
                      label: t("Current database"),
                      value: data.settings.database,
                      icon: Database,
                    },
                    {
                      label: t("Connected as"),
                      value: data.settings.currentUser,
                      icon: Users,
                    },
                    {
                      label: t("Password encryption"),
                      value: data.settings.passwordEncryption ?? "unknown",
                      icon: KeyRound,
                    },
                    {
                      label: t("TLS cipher"),
                      value: data.connection.tlsCipher ?? "—",
                      icon: Lock,
                    },
                    {
                      label: t("Data directory"),
                      value: data.settings.dataDirectory ?? "—",
                      icon: HardDrive,
                    },
                  ].map((item) => {
                    const Icon = item.icon;

                    return (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-4 px-5 py-3.5"
                      >
                        <span className="flex items-center gap-2.5 text-xs text-[var(--muted-2)]">
                          <Icon size={14} className="text-[var(--muted-3)]" />
                          {item.label}
                        </span>

                        <span className="max-w-[60%] truncate font-mono text-[11px] text-[var(--text-2)]">
                          {item.value}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Panel>

              <Panel>
                <PanelHeader
                  title={t("Server hardening")}
                  description={t("Settings that affect auditing and access.")}
                />

                <div className="divide-y divide-[var(--border-5)]">
                  {[
                    {
                      label: t("SSL enabled"),
                      value: data.settings.ssl,
                      good: enabled(data.settings.ssl),
                    },
                    {
                      label: t("Log connections"),
                      value: data.settings.logConnections,
                      good: enabled(data.settings.logConnections),
                    },
                    {
                      label: t("Log disconnections"),
                      value: data.settings.logDisconnections,
                      good: enabled(data.settings.logDisconnections),
                    },
                    {
                      label: t("Log statements"),
                      value: data.settings.logStatement,
                      good:
                        Boolean(data.settings.logStatement) &&
                        data.settings.logStatement !== "none",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <span className="text-xs text-[var(--muted-2)]">
                        {item.label}
                      </span>

                      <span className="flex items-center gap-2 text-[11px]">
                        {item.good ? (
                          <CheckCircle2
                            size={13}
                            className="text-[var(--accent)]"
                          />
                        ) : (
                          <FileWarning
                            size={13}
                            className="text-amber-400"
                          />
                        )}
                        <span className="font-mono text-[var(--text-2)]">
                          {item.value ?? "—"}
                        </span>
                      </span>
                    </div>
                  ))}

                  <div className="px-5 py-3.5 text-[11px] leading-relaxed text-[var(--muted-3)]">
                    {t("Hardening flags are read-only here. Change them in")}{" "}
                    <code className="font-mono text-[var(--muted-2)]">
                      postgresql.conf
                    </code>{" "}
                    {t("and reload the server.")}
                  </div>
                </div>
              </Panel>
            </div>

            <Panel className="mt-5">
              <PanelHeader
                title={t("Row-level security")}
                description={t("{enabled} of {total} tables have RLS enabled", { enabled: rlsTables.length, total: data.tables.length })}
              />

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="bg-[var(--row)] text-[var(--muted)]">
                    <tr>
                      <th className="px-5 py-4 font-medium">{t("Table")}</th>
                      <th className="px-5 py-4 font-medium">RLS</th>
                      <th className="px-5 py-4 font-medium">{t("Force RLS")}</th>
                      <th className="px-5 py-4 font-medium">{t("Policies")}</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[var(--border-3)]">
                    {loading && <TableSkeleton rows={4} columns={4} />}

                    {!loading &&
                      data.tables.map((table) => (
                        <tr
                          key={`${table.schema}.${table.name}`}
                          className="transition hover:bg-[var(--panel-2)]"
                        >
                          <td className="px-5 py-3.5">
                            <span className="text-[var(--muted-3)]">
                              {table.schema}.
                            </span>
                            <span className="text-[var(--fg)]">{table.name}</span>
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge
                              tone={table.rls_enabled ? "green" : "neutral"}
                            >
                              {table.rls_enabled ? t("Enabled") : t("Disabled")}
                            </Badge>
                          </td>
                          <td className="px-5 py-3.5 text-[var(--muted-2)]">
                            {table.force_rls ? t("Yes") : t("No")}
                          </td>
                          <td className="px-5 py-3.5 text-[var(--muted-2)]">
                            {table.policies}
                          </td>
                        </tr>
                      ))}

                    {!loading && data.tables.length === 0 && (
                      <tr>
                        <td colSpan={4}>
                          <EmptyState
                            icon={ShieldCheck}
                            title={t("No user tables found")}
                            description={t("Create a table to manage its row-level security.")}
                          />
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-[var(--border)] px-5 py-3 text-[11px] text-[var(--muted-3)]">
                {t("Enable RLS in the SQL Editor:")}{" "}
                <code className="font-mono text-[var(--muted-2)]">
                  ALTER TABLE schema.table ENABLE ROW LEVEL SECURITY;
                </code>
              </div>
            </Panel>

            <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
              <Panel>
                <PanelHeader
                  title={t("Host-based authentication")}
                  description={t("Rules from pg_hba.conf, in match order.")}
                />

                {data.hbaError ? (
                  <div className="px-5 py-6 text-xs leading-relaxed text-[var(--muted)]">
                    <p className="mb-2 flex items-center gap-2 text-amber-300">
                      <FileWarning size={14} />
                      {t("Rules unavailable")}
                    </p>
                    {data.hbaError}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-[11px]">
                      <thead className="bg-[var(--row)] text-[var(--muted)]">
                        <tr>
                          <th className="px-4 py-3 font-medium">#</th>
                          <th className="px-4 py-3 font-medium">{t("Type")}</th>
                          <th className="px-4 py-3 font-medium">{t("Database")}</th>
                          <th className="px-4 py-3 font-medium">{t("User")}</th>
                          <th className="px-4 py-3 font-medium">{t("Address")}</th>
                          <th className="px-4 py-3 font-medium">{t("Method")}</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-[var(--border-3)]">
                        {data.hbaRules.map((rule, index) => (
                          <tr key={rule.rule_number ?? `rule-${index}`}>
                            <td className="px-4 py-2.5 text-[var(--muted-3)]">
                              {rule.rule_number ?? "—"}
                            </td>
                            <td className="px-4 py-2.5 text-[var(--text-2)]">
                              {rule.type ?? "—"}
                            </td>
                            <td className="px-4 py-2.5 text-[var(--text-2)]">
                              {joinList(rule.database) === "all" ? t("all") : joinList(rule.database)}
                            </td>
                            <td className="px-4 py-2.5 text-[var(--text-2)]">
                              {joinList(rule.user_name) === "all" ? t("all") : joinList(rule.user_name)}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-[var(--muted-2)]">
                              {rule.address ?? "—"}
                            </td>
                            <td className="px-4 py-2.5">
                              <Badge
                                tone={
                                  rule.auth_method === "trust"
                                    ? "red"
                                    : rule.auth_method === "scram-sha-256" ||
                                        rule.auth_method === "md5"
                                      ? "green"
                                      : "neutral"
                                }
                              >
                                {rule.auth_method ?? "—"}
                              </Badge>
                            </td>
                          </tr>
                        ))}

                        {data.hbaRules.length === 0 && (
                          <tr>
                            <td colSpan={6}>
                              <EmptyState
                                icon={FileWarning}
                                title={t("No rules returned")}
                                description={t("pg_hba_file_rules is empty or not readable.")}
                              />
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>

              <Panel>
                <PanelHeader
                  title={t("Extensions")}
                  description={t("{count} installed in {database}", { count: data.extensions.length, database: data.settings.database })}
                  actions={<Puzzle size={16} className="text-[var(--muted-3)]" />}
                />

                <div className="flex flex-wrap gap-2 p-5">
                  {data.extensions.map((extension) => (
                    <span
                      key={extension.name}
                      className="rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-[11px] text-[var(--text-2)]"
                    >
                      {extension.name}
                      <span className="ml-2 font-mono text-[10px] text-[var(--muted-3)]">
                        {extension.version}
                      </span>
                    </span>
                  ))}

                  {data.extensions.length === 0 && (
                    <EmptyState
                      icon={Puzzle}
                      title={t("No extensions")}
                      description={t("No extensions are installed in this database.")}
                    />
                  )}
                </div>
              </Panel>
            </div>
          </>
        )}

        {loading && !data && (
          <div className="flex items-center justify-center gap-3 py-24 text-xs text-[var(--muted)]">
            <RefreshCw size={16} className="animate-spin" />
            {t("Loading security information...")}
          </div>
        )}
      </div>
    </AppShell>
  );
}
