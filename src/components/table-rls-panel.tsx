"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, LockKeyhole, Plus, RefreshCw, Shield, ShieldOff, Trash2 } from "lucide-react";
import { Alert, Badge, Panel, PanelHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

type PolicyCommand = "ALL" | "SELECT" | "INSERT" | "UPDATE" | "DELETE";

type Policy = {
  name: string;
  permissive: "PERMISSIVE" | "RESTRICTIVE";
  roles: string[];
  command: PolicyCommand;
  using_expression: string | null;
  with_check_expression: string | null;
};

type SecurityInfo = {
  success: boolean;
  enabled: boolean;
  force: boolean;
  policies: Policy[];
  roles: string[];
  error?: string;
};

type PolicyDraft = {
  name: string;
  command: PolicyCommand;
  roles: string[];
  permissive: boolean;
  usingExpression: string;
  withCheckExpression: string;
};

const emptyDraft = (): PolicyDraft => ({
  name: "",
  command: "SELECT",
  roles: ["PUBLIC"],
  permissive: true,
  usingExpression: "true",
  withCheckExpression: "",
});

function normalizeRoles(value: unknown): string[] {
  if (Array.isArray(value)) {
    if (value.every((role) => typeof role === "string")) return value;
    throw new Error("The server returned an invalid policy roles list.");
  }

  if (typeof value !== "string") {
    throw new Error("The server returned an invalid policy roles list.");
  }

  const raw = value.trim();
  if (!raw) return [];
  if (raw.startsWith("[")) {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((role) => typeof role === "string")) {
      return parsed;
    }
    throw new Error("The server returned an invalid policy roles list.");
  }
  if (raw.startsWith("{") && raw.endsWith("}")) {
    const content = raw.slice(1, -1);
    if (!content) return [];
    return content.split(",").map((role) => role.replace(/^"|"$/g, ""));
  }

  return [raw];
}

export default function TableRlsPanel({
  database,
  schema,
  table,
}: {
  database: string;
  schema: string;
  table: string;
}) {
  const { t } = useI18n();
  const [info, setInfo] = useState<SecurityInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<PolicyDraft>(emptyDraft);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [template, setTemplate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ database, schema, table });
      const response = await fetch(`/api/table-admin/rls?${params}`, {
        cache: "no-store",
      });
      const result = (await response.json()) as SecurityInfo;
      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not load row-level security."));
      }
      if (!Array.isArray(result.policies)) {
        throw new Error(t("The server returned an invalid policies list."));
      }
      setInfo({
        ...result,
        roles: normalizeRoles(result.roles),
        policies: result.policies.map((policy) => ({
          ...policy,
          roles: normalizeRoles(policy.roles),
        })),
      });
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? t(loadError.message)
          : t("Could not load row-level security."),
      );
    } finally {
      setLoading(false);
    }
  }, [database, schema, table, t]);

  useEffect(() => {
    setInfo(null);
    setDraft(emptyDraft());
    setEditingName(null);
    setTemplate("");
    load();
  }, [load]);

  async function submit(action: string, values: Record<string, unknown>) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/table-admin/rls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ database, schema, table, action, ...values }),
      });
      const result = (await response.json()) as {
        success: boolean;
        error?: string;
        message?: string;
      };
      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not update table security."));
      }

      setMessage(t(result.message || "Table security updated."));
      await load();
      return true;
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? t(submitError.message)
          : t("Could not update table security."),
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function setRls(enabled: boolean) {
    if (!info) return;

    let warning = enabled
      ? info.policies.length === 0
        ? t("This table has no policies. Enabling RLS will deny access to rows for roles that do not bypass RLS. Continue?")
        : t("Enabling RLS changes which rows database roles can access. Continue?")
      : t("Disabling RLS removes row-level policy enforcement for this table. Continue?");
    const force = enabled ? info.force : false;
    if (!enabled && info.force) {
      warning += `\n\n${t("Force RLS will also be disabled.")}`;
    }
    if (!window.confirm(warning)) return;

    await submit("set-rls", { enabled, force, confirmed: true });
  }

  async function setForce(force: boolean) {
    if (!info) return;
    const warning = force
      ? t("Force RLS also applies policies to the table owner. Misconfigured policies can block the application. Continue?")
      : t("Stop forcing RLS for the table owner?");
    if (!window.confirm(warning)) return;

    await submit("set-rls", {
      enabled: info.enabled,
      force,
      confirmed: true,
    });
  }

  function applyTemplate(value: string) {
    setTemplate(value);
    if (value === "public-read") {
      setDraft({
        name: "public_read",
        command: "SELECT",
        roles: ["PUBLIC"],
        permissive: true,
        usingExpression: "true",
        withCheckExpression: "",
      });
    } else if (value === "current-role-owns-row") {
      setDraft({
        name: "current_role_owns_row",
        command: "ALL",
        roles: ["PUBLIC"],
        permissive: true,
        usingExpression: "owner = current_user",
        withCheckExpression: "owner = current_user",
      });
    } else if (value === "authenticated-read") {
      setDraft({
        name: "authenticated_read",
        command: "SELECT",
        roles: ["authenticated"],
        permissive: true,
        usingExpression: "true",
        withCheckExpression: "",
      });
    }
  }

  function editPolicy(policy: Policy) {
    setEditingName(policy.name);
    setTemplate("");
    setDraft({
      name: policy.name,
      command: policy.command,
      roles: policy.roles,
      permissive: policy.permissive === "PERMISSIVE",
      usingExpression: policy.using_expression ?? "",
      withCheckExpression: policy.with_check_expression ?? "",
    });
  }

  async function savePolicy() {
    const saved = await submit("save-policy", {
      policy: {
        ...draft,
        originalName: editingName,
      },
    });
    if (saved) {
      setDraft(emptyDraft());
      setEditingName(null);
      setTemplate("");
    }
  }

  async function deletePolicy(name: string) {
    if (!window.confirm(t('Delete policy "{name}"?', { name }))) return;
    await submit("delete-policy", { policyName: name });
  }

  const authenticatedRoleAvailable = Boolean(
    info?.roles.includes("authenticated"),
  );

  return (
    <div className="space-y-5">
      {error && <Alert tone="error" onClose={() => setError("")}>{error}</Alert>}
      {message && <Alert tone="success" onClose={() => setMessage("")}>{message}</Alert>}

      <Panel>
        <PanelHeader
          title={t("Row Level Security")}
          description={t("{table} · PostgreSQL row-level access policies", { table: `${schema}.${table}` })}
          actions={
            <button
              onClick={load}
              disabled={loading || busy}
              aria-label={t("Refresh RLS settings")}
              className="rounded-lg border border-[var(--border)] p-2 text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
          }
        />
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <div className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--panel-2)] p-4">
            <div className="flex gap-3">
              <Shield size={18} className="mt-0.5 text-[var(--accent)]" />
              <div>
                <div className="text-sm font-medium text-[var(--fg-strong)]">{t("Enable RLS")}</div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {t("Restrict rows according to the policies below.")}
                </p>
              </div>
            </div>
            <button
              role="switch"
              aria-checked={Boolean(info?.enabled)}
              aria-label={t("Enable row-level security")}
              disabled={loading || busy || !info}
              onClick={() => setRls(!info?.enabled)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
                info?.enabled ? "bg-[var(--accent)]" : "bg-[var(--border-2)]"
              }`}
            >
              <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                info?.enabled ? "left-6" : "left-1"
              }`} />
            </button>
          </div>

          <div className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--panel-2)] p-4">
            <div className="flex gap-3">
              <LockKeyhole size={18} className="mt-0.5 text-[var(--accent)]" />
              <div>
                <div className="text-sm font-medium text-[var(--fg-strong)]">{t("Force RLS")}</div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {t("Apply row policies to the table owner as well.")}
                </p>
              </div>
            </div>
            <button
              role="switch"
              aria-checked={Boolean(info?.force)}
              aria-label={t("Force row-level security")}
              disabled={loading || busy || !info?.enabled}
              onClick={() => setForce(!info?.force)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
                info?.force ? "bg-[var(--accent)]" : "bg-[var(--border-2)]"
              }`}
            >
              <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
                info?.force ? "left-6" : "left-1"
              }`} />
            </button>
          </div>
        </div>

        {info && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] px-5 py-3">
            <Badge tone={info.enabled ? "green" : "amber"}>
              {info.enabled ? t("RLS enabled") : t("RLS disabled")}
            </Badge>
            {info.force && <Badge tone="blue">{t("Force RLS")}</Badge>}
            <span className="text-xs text-[var(--muted)]">
              {t("{count} {policies}", { count: info.policies.length, policies: t(info.policies.length === 1 ? "policy" : "policies") })}
            </span>
          </div>
        )}

        {info?.enabled && info.policies.length === 0 && (
          <div className="border-t border-[var(--border)] px-5 py-3 text-xs text-amber-500">
            {t("RLS is enabled but no policies exist. Normal roles cannot access any rows.")}
          </div>
        )}
      </Panel>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel>
          <PanelHeader
            title={t("Policies")}
            description={t("Create row-level access rules for database roles.")}
            actions={<Badge tone="neutral">{info?.policies.length ?? 0}</Badge>}
          />
          {loading ? (
            <div className="flex items-center gap-2 p-5 text-xs text-[var(--muted)]">
              <RefreshCw size={14} className="animate-spin" /> {t("Loading policies...")}
            </div>
          ) : !info?.policies.length ? (
            <p className="p-5 text-xs text-[var(--muted)]">{t("No policies are defined for this table.")}</p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {info.policies.map((policy) => (
                <div key={policy.name} className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-[var(--fg-strong)]">{policy.name}</span>
                      <Badge tone="neutral">{policy.command}</Badge>
                      <Badge tone={policy.permissive === "PERMISSIVE" ? "green" : "blue"}>
                        {t(policy.permissive.toLowerCase())}
                      </Badge>
                    </div>
                    <p className="mt-2 text-[11px] text-[var(--muted)]">
                      {t("To")}: {policy.roles.join(", ")}
                    </p>
                    {(policy.using_expression || policy.with_check_expression) && (
                      <p className="mt-1 break-all font-mono text-[10px] text-[var(--muted-2)]">
                        {policy.using_expression && `USING (${policy.using_expression})`}
                        {policy.using_expression && policy.with_check_expression && " · "}
                        {policy.with_check_expression && `WITH CHECK (${policy.with_check_expression})`}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => editPolicy(policy)}
                      className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[11px] text-[var(--text-2)] hover:bg-[var(--hover)]"
                    >
                      {t("Edit")}
                    </button>
                    <button
                      onClick={() => deletePolicy(policy.name)}
                      disabled={busy}
                      aria-label={t("Delete policy {name}", { name: policy.name })}
                      className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title={editingName ? `${t("Edit policy")}: ${editingName}` : t("New policy")}
            description={t("Policy expressions are PostgreSQL boolean expressions.")}
            actions={
              editingName ? (
                <button
                  onClick={() => {
                    setDraft(emptyDraft());
                    setEditingName(null);
                    setTemplate("");
                  }}
                  className="text-xs text-[var(--muted)] hover:text-[var(--fg-strong)]"
                >
                  {t("Cancel edit")}
                </button>
              ) : null
            }
          />
          <div className="space-y-4 p-5">
            {!editingName && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-2)]">{t("Start from a template")}</span>
                <select
                  value={template}
                  onChange={(event) => applyTemplate(event.target.value)}
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs"
                >
                  <option value="">{t("Custom policy")}</option>
                  <option value="public-read">{t("Public read-only")}</option>
                  <option value="current-role-owns-row">{t("Rows owned by current database role")}</option>
                  {authenticatedRoleAvailable && (
                    <option value="authenticated-read">{t("Authenticated role can read")}</option>
                  )}
                </select>
                {template === "current-role-owns-row" && (
                  <span className="mt-1 block text-[10px] text-[var(--muted)]">
                    {t("Change")} <code>owner</code> {t("in both expressions to your ownership column.")}
                  </span>
                )}
              </label>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-2)]">{t("Policy name")}</span>
                <input
                  value={draft.name}
                  onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                  maxLength={63}
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs"
                  placeholder="policy_name"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-2)]">{t("Command")}</span>
                <select
                  value={draft.command}
                  onChange={(event) => {
                    const command = event.target.value as PolicyCommand;
                    setDraft((current) => ({
                      ...current,
                      command,
                      usingExpression: command === "INSERT" ? "" : current.usingExpression,
                      withCheckExpression:
                        command === "SELECT" || command === "DELETE"
                          ? ""
                          : current.withCheckExpression,
                    }));
                  }}
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs"
                >
                  {(["ALL", "SELECT", "INSERT", "UPDATE", "DELETE"] as const).map((command) => (
                    <option key={command} value={command}>{command}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-2)]">{t("Roles")}</span>
                <select
                  multiple
                  size={Math.min(5, (info?.roles.length ?? 0) + 1)}
                  value={draft.roles}
                  onChange={(event) => setDraft((current) => ({
                    ...current,
                    roles: Array.from(event.target.selectedOptions, (option) => option.value),
                  }))}
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-2 py-2 text-xs"
                >
                  <option value="PUBLIC">{t("PUBLIC (all roles)")}</option>
                  {info?.roles.map((role) => <option key={role} value={role}>{role}</option>)}
                </select>
                <span className="mt-1 block text-[10px] text-[var(--muted)]">{t("Use Ctrl/Cmd to select multiple roles.")}</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-2)]">{t("Policy mode")}</span>
                <select
                  value={draft.permissive ? "permissive" : "restrictive"}
                  onChange={(event) => setDraft((current) => ({ ...current, permissive: event.target.value === "permissive" }))}
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs"
                >
                  <option value="permissive">{t("Permissive (OR)")}</option>
                  <option value="restrictive">{t("Restrictive (AND)")}</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[var(--text-2)]">USING {t("expression")}</span>
              <textarea
                value={draft.usingExpression}
                disabled={draft.command === "INSERT"}
                onChange={(event) => setDraft((current) => ({ ...current, usingExpression: event.target.value }))}
                rows={2}
                className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 font-mono text-xs disabled:opacity-50"
                placeholder="owner_id = current_user"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[var(--text-2)]">WITH CHECK {t("expression")}</span>
              <textarea
                value={draft.withCheckExpression}
                disabled={draft.command === "SELECT" || draft.command === "DELETE"}
                onChange={(event) => setDraft((current) => ({ ...current, withCheckExpression: event.target.value }))}
                rows={2}
                className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 font-mono text-xs disabled:opacity-50"
                placeholder="owner_id = current_user"
              />
            </label>
            <p className="text-[10px] leading-relaxed text-[var(--muted)]">
              {t("Templates only prefill fields; save the policy after reviewing its expressions. Empty expressions deny access by default.")}
            </p>
            <button
              onClick={savePolicy}
              disabled={busy || loading || !info}
              className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {busy ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
              {busy ? t("Saving...") : editingName ? t("Save policy") : <><Plus size={14} /> {t("Create policy")}</>}
            </button>
          </div>
        </Panel>
      </div>

      {!info?.enabled && !loading && (
        <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
          <ShieldOff size={14} />
          {t("Policies are stored but are not enforced until RLS is enabled.")}
        </div>
      )}
    </div>
  );
}
