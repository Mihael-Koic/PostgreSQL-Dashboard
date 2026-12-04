"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  ChevronUp,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Alert, Badge, Panel, PanelHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

type Column = {
  name: string;
  type: string;
  nullable: boolean;
  default_value: string | null;
  identity: string;
  generated: string;
};

type Index = {
  name: string;
  definition: string;
  unique: boolean;
  constraint_backed: boolean;
};

type Constraint = {
  name: string;
  kind: string;
  definition: string;
};

type StructureInfo = {
  success: boolean;
  columns: Column[];
  indexes: Index[];
  constraints: Constraint[];
  error?: string;
};

type ColumnDraft = {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue: string;
};

type ForeignKeyAction =
  | "NO ACTION"
  | "RESTRICT"
  | "CASCADE"
  | "SET NULL"
  | "SET DEFAULT";

const columnTypes = [
  "smallint",
  "integer",
  "bigint",
  "numeric",
  "decimal",
  "real",
  "double precision",
  "boolean",
  "text",
  "varchar",
  "uuid",
  "jsonb",
  "date",
  "time",
  "timestamp",
  "timestamptz",
  "interval",
  "bytea",
];

const foreignKeyActions: ForeignKeyAction[] = [
  "NO ACTION",
  "RESTRICT",
  "CASCADE",
  "SET NULL",
  "SET DEFAULT",
];

const emptyColumn = (): ColumnDraft => ({
  name: "",
  type: "text",
  nullable: true,
  defaultValue: "",
});

export default function TableStructurePanel({
  database,
  schema,
  table,
  onChanged,
}: {
  database: string;
  schema: string;
  table: string;
  onChanged?: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [structure, setStructure] = useState<StructureInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [columnDraft, setColumnDraft] = useState<ColumnDraft>(emptyColumn);
  const [editingColumn, setEditingColumn] = useState<Column | null>(null);
  const [showColumnForm, setShowColumnForm] = useState(false);

  const [indexName, setIndexName] = useState("");
  const [indexColumns, setIndexColumns] = useState<string[]>([]);
  const [indexMethod, setIndexMethod] = useState("btree");
  const [indexUnique, setIndexUnique] = useState(false);
  const [showIndexForm, setShowIndexForm] = useState(false);

  const [constraintKind, setConstraintKind] = useState("unique");
  const [constraintName, setConstraintName] = useState("");
  const [constraintColumns, setConstraintColumns] = useState<string[]>([]);
  const [checkExpression, setCheckExpression] = useState("");
  const [targetSchema, setTargetSchema] = useState(schema);
  const [targetTable, setTargetTable] = useState("");
  const [targetColumns, setTargetColumns] = useState("");
  const [onDelete, setOnDelete] = useState<ForeignKeyAction>("NO ACTION");
  const [onUpdate, setOnUpdate] = useState<ForeignKeyAction>("NO ACTION");
  const [showConstraintForm, setShowConstraintForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ database, schema, table });
      const response = await fetch(`/api/table-admin/structure?${params}`, {
        cache: "no-store",
      });
      const result = (await response.json()) as StructureInfo;
      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not load table structure."));
      }
      setStructure(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? t(loadError.message)
          : t("Could not load table structure."),
      );
    } finally {
      setLoading(false);
    }
  }, [database, schema, table, t]);

  useEffect(() => {
    setStructure(null);
    setTargetSchema(schema);
    setColumnDraft(emptyColumn());
    setEditingColumn(null);
    setShowColumnForm(false);
    setIndexName("");
    setIndexColumns([]);
    setConstraintName("");
    setConstraintColumns([]);
    load();
  }, [load, schema]);

  async function submit(action: string, values: Record<string, unknown>) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/table-admin/structure", {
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
        throw new Error(result.error || t("Could not update table structure."));
      }

      setMessage(t(result.message || "Table structure updated."));
      await load();
      await onChanged?.();
      return true;
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? t(submitError.message)
          : t("Could not update table structure."),
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  function startAddColumn() {
    setEditingColumn(null);
    setColumnDraft(emptyColumn());
    setShowColumnForm(true);
  }

  function startEditColumn(column: Column) {
    setEditingColumn(column);
    setColumnDraft({
      name: column.name,
      type: column.type,
      nullable: column.nullable,
      defaultValue: column.default_value ?? "",
    });
    setShowColumnForm(true);
  }

  async function saveColumn() {
    const saved = editingColumn
      ? await submit("update-column", {
          columnName: editingColumn.name,
          name: columnDraft.name,
          ...(columnDraft.type !== editingColumn.type && { type: columnDraft.type }),
          ...(columnDraft.nullable !== editingColumn.nullable && {
            nullable: columnDraft.nullable,
          }),
          ...(columnDraft.defaultValue !== (editingColumn.default_value ?? "") && {
            defaultValue: columnDraft.defaultValue,
          }),
        })
      : await submit("add-column", columnDraft);

    if (saved) {
      setColumnDraft(emptyColumn());
      setEditingColumn(null);
      setShowColumnForm(false);
    }
  }

  async function dropColumn(column: Column) {
    const dependent = column.identity || column.generated
      ? `\n\n${t("This column is identity/generated; PostgreSQL may reject removal if other objects depend on it.")}`
      : "";
    if (!window.confirm(
      `${t('Remove column "{name}"?', { name: column.name })} ${t("This does not use CASCADE, so PostgreSQL will reject the change if dependent objects exist.")}${dependent}`,
    )) return;

    await submit("drop-column", { name: column.name, confirmed: true });
  }

  async function createIndex() {
    const saved = await submit("create-index", {
      name: indexName,
      columns: indexColumns,
      method: indexMethod,
      unique: indexUnique,
    });
    if (saved) {
      setIndexName("");
      setIndexColumns([]);
      setIndexUnique(false);
      setShowIndexForm(false);
    }
  }

  async function dropIndex(index: Index) {
    if (!window.confirm(`${t('Remove index "{name}"?', { name: index.name })} ${t("This can affect query performance.")}`)) return;
    await submit("drop-index", {
      indexName: index.name,
      confirmed: true,
    });
  }

  async function createConstraint() {
    const saved = await submit("create-constraint", {
      constraintName,
      constraintKind,
      columns: constraintColumns,
      expression: checkExpression,
      targetSchema,
      targetTable,
      targetColumns: targetColumns
        .split(",")
        .map((column) => column.trim())
        .filter(Boolean),
      onDelete,
      onUpdate,
    });
    if (saved) {
      setConstraintName("");
      setConstraintColumns([]);
      setCheckExpression("");
      setTargetTable("");
      setTargetColumns("");
      setShowConstraintForm(false);
    }
  }

  async function dropConstraint(constraint: Constraint) {
    if (!window.confirm(
      t('Remove {kind} constraint "{name}"? This does not use CASCADE.', { kind: t(constraint.kind), name: constraint.name }),
    )) return;
    await submit("drop-constraint", {
      constraintName: constraint.name,
      confirmed: true,
    });
  }

  const columns = structure?.columns ?? [];
  const isGenerated = Boolean(editingColumn?.identity || editingColumn?.generated);

  return (
    <div className="space-y-5">
      {error && <Alert tone="error" onClose={() => setError("")}>{error}</Alert>}
      {message && <Alert tone="success" onClose={() => setMessage("")}>{message}</Alert>}

      <Panel>
        <PanelHeader
          title={t("Columns · {table}", { table: `${schema}.${table}` })}
          description={t("Add, rename, and alter columns. Destructive changes never use CASCADE.")}
          actions={
            <div className="flex items-center gap-2">
              <button
                onClick={load}
                disabled={loading || busy}
                aria-label={t("Refresh table structure")}
                className="rounded-lg border border-[var(--border)] p-2 text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-50"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
              <button
                onClick={startAddColumn}
                disabled={loading || busy || showColumnForm}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-medium text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <Plus size={13} /> {t("Add column")}
              </button>
            </div>
          }
        />

        {showColumnForm && (
          <div className="border-b border-[var(--border)] bg-[var(--panel-2)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold">{editingColumn ? t("Edit column") : t("New column")}</h3>
              <button
                onClick={() => {
                  setShowColumnForm(false);
                  setEditingColumn(null);
                }}
                className="text-xs text-[var(--muted)] hover:text-[var(--fg-strong)]"
              >
                {t("Cancel")}
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <label className="block">
                <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Column name")}</span>
                <input
                  value={columnDraft.name}
                  onChange={(event) => setColumnDraft((current) => ({ ...current, name: event.target.value }))}
                  maxLength={63}
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Data type")}</span>
                <input
                  list="table-structure-column-types"
                  value={columnDraft.type}
                  disabled={isGenerated}
                  onChange={(event) => setColumnDraft((current) => ({ ...current, type: event.target.value }))}
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs disabled:opacity-50"
                />
                <datalist id="table-structure-column-types">
                  {[
                    ...columnTypes,
                    "varchar(255)",
                    "numeric(10,2)",
                    "decimal(10,2)",
                    "char(1)",
                    "timestamp with time zone",
                    "timestamp without time zone",
                    "time with time zone",
                  ].map((type) => <option key={type} value={type} />)}
                </datalist>
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Default value")}</span>
                <input
                  value={columnDraft.defaultValue}
                  disabled={isGenerated}
                  onChange={(event) => setColumnDraft((current) => ({ ...current, defaultValue: event.target.value }))}
                  placeholder="e.g. 0, 'draft', now()"
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 font-mono text-xs disabled:opacity-50"
                />
              </label>
              <div className="flex items-end gap-3">
                <label className="flex h-9 items-center gap-2 text-xs text-[var(--text-2)]">
                  <input
                    type="checkbox"
                    checked={columnDraft.nullable}
                    disabled={isGenerated}
                    onChange={(event) => setColumnDraft((current) => ({ ...current, nullable: event.target.checked }))}
                    className="accent-[var(--accent)]"
                  />
                  {t("Nullable")}
                </label>
                <button
                  onClick={saveColumn}
                  disabled={busy || !columnDraft.name.trim()}
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-[var(--accent-contrast)] disabled:opacity-50"
                >
                  {busy ? <RefreshCw size={13} className="animate-spin" /> : <Check size={13} />}
                  {editingColumn ? t("Save") : t("Add")}
                </button>
              </div>
            </div>
            <p className="mt-2 text-[10px] text-[var(--muted)]">
              {t("Defaults accept numeric values, quoted strings, booleans, NULL, now(), and UUID generators.")}
              {isGenerated && ` ${t("Identity/generated columns can only be renamed here.")}`}
            </p>
          </div>
        )}

        {loading ? (
          <div className="flex items-center gap-2 p-5 text-xs text-[var(--muted)]">
            <RefreshCw size={14} className="animate-spin" /> {t("Loading columns...")}
          </div>
        ) : !columns.length ? (
          <p className="p-5 text-xs text-[var(--muted)]">{t("No columns found.")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-[var(--panel-2)] text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3">{t("Column")}</th>
                  <th className="px-4 py-3">{t("Type")}</th>
                  <th className="px-4 py-3">{t("Nullable")}</th>
                  <th className="px-4 py-3">{t("Default")}</th>
                  <th className="px-4 py-3">{t("Generation")}</th>
                  <th className="px-4 py-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {columns.map((column) => (
                  <tr key={column.name} className="hover:bg-[var(--hover)]">
                    <td className="px-4 py-3 font-mono font-medium text-[var(--fg-strong)]">{column.name}</td>
                    <td className="px-4 py-3 font-mono text-[var(--text-2)]">{column.type}</td>
                    <td className="px-4 py-3">
                      <Badge tone={column.nullable ? "neutral" : "amber"}>
                        {column.nullable ? "NULL" : "NOT NULL"}
                      </Badge>
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-3 font-mono text-[var(--muted)]">
                      {column.default_value || "—"}
                    </td>
                    <td className="px-4 py-3 text-[var(--muted)]">
                      {column.identity ? t("identity") : column.generated ? t("generated") : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => startEditColumn(column)}
                          disabled={busy || showColumnForm}
                          className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[11px] text-[var(--text-2)] hover:bg-[var(--hover)] disabled:opacity-50"
                        >
                          {t("Edit")}
                        </button>
                        <button
                          onClick={() => dropColumn(column)}
                          disabled={busy}
                          aria-label={t("Remove column {name}", { name: column.name })}
                          className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel>
          <PanelHeader
            title={t("Indexes")}
            description={t("Create indexes for query performance and uniqueness.")}
            actions={
              <button
                onClick={() => setShowIndexForm((value) => !value)}
                disabled={busy || columns.length === 0}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[11px] text-[var(--text-2)] hover:bg-[var(--hover)] disabled:opacity-50"
              >
                {showIndexForm ? <ChevronUp size={13} /> : <Plus size={13} />}
                {showIndexForm ? t("Close") : t("Create index")}
              </button>
            }
          />
          {showIndexForm && (
            <div className="space-y-3 border-b border-[var(--border)] bg-[var(--panel-2)] p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Index name")}</span>
                  <input value={indexName} onChange={(event) => setIndexName(event.target.value)} maxLength={63}
                    className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Method")}</span>
                  <select value={indexMethod} onChange={(event) => setIndexMethod(event.target.value)}
                    className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs">
                    {["btree", "hash", "gist", "gin", "brin"].map((method) => <option key={method}>{method}</option>)}
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Columns")}</span>
                <select multiple size={Math.min(5, columns.length)} value={indexColumns}
                  onChange={(event) => setIndexColumns(Array.from(event.target.selectedOptions, (option) => option.value))}
                  className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-2 py-2 text-xs">
                  {columns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}
                </select>
              </label>
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[var(--text-2)]">
                  <input type="checkbox" checked={indexUnique} onChange={(event) => setIndexUnique(event.target.checked)}
                    className="accent-[var(--accent)]" />
                  {t("Unique index")}
                </label>
                <button onClick={createIndex} disabled={busy || !indexName.trim() || !indexColumns.length}
                  className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-medium text-[var(--accent-contrast)] disabled:opacity-50">
                  {busy ? t("Creating...") : t("Create index")}
                </button>
              </div>
            </div>
          )}
          {!structure?.indexes.length ? (
            <p className="p-5 text-xs text-[var(--muted)]">{t("No indexes found.")}</p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {structure.indexes.map((index) => (
                <div key={index.name} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-[var(--fg-strong)]">{index.name}</span>
                      {index.unique && <Badge tone="blue">UNIQUE</Badge>}
                      {index.constraint_backed && <Badge tone="amber">{t("constraint")}</Badge>}
                    </div>
                    <p className="mt-1 break-all font-mono text-[10px] text-[var(--muted)]">{index.definition}</p>
                  </div>
                  <button
                    onClick={() => dropIndex(index)}
                    disabled={busy || index.constraint_backed}
                    aria-label={t("Remove index {name}", { name: index.name })}
                    title={index.constraint_backed ? t("Remove its constraint instead") : t("Remove index")}
                    className="shrink-0 rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10 disabled:opacity-40"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title={t("Constraints")}
            description={t("Manage primary keys, uniqueness, checks, and foreign keys.")}
            actions={
              <button
                onClick={() => setShowConstraintForm((value) => !value)}
                disabled={busy}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[11px] text-[var(--text-2)] hover:bg-[var(--hover)] disabled:opacity-50"
              >
                {showConstraintForm ? <ChevronUp size={13} /> : <Plus size={13} />}
                {showConstraintForm ? t("Close") : t("Add constraint")}
              </button>
            }
          />
          {showConstraintForm && (
            <div className="space-y-3 border-b border-[var(--border)] bg-[var(--panel-2)] p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Constraint name")}</span>
                  <input value={constraintName} onChange={(event) => setConstraintName(event.target.value)} maxLength={63}
                    className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Type")}</span>
                  <select value={constraintKind} onChange={(event) => setConstraintKind(event.target.value)}
                    className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs">
                    <option value="primary">{t("Primary key")}</option>
                    <option value="unique">{t("Unique")}</option>
                    <option value="check">{t("Check")}</option>
                    <option value="foreign-key">{t("Foreign key")}</option>
                  </select>
                </label>
              </div>

              {constraintKind === "check" ? (
                <label className="block">
                  <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Check expression")}</span>
                  <input value={checkExpression} onChange={(event) => setCheckExpression(event.target.value)}
                    placeholder="price >= 0"
                    className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 font-mono text-xs" />
                </label>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Local columns")}</span>
                    <select multiple size={Math.min(5, columns.length)} value={constraintColumns}
                      onChange={(event) => setConstraintColumns(Array.from(event.target.selectedOptions, (option) => option.value))}
                      className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-2 py-2 text-xs">
                      {columns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}
                    </select>
                  </label>
                  {constraintKind === "foreign-key" && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Referenced schema")}</span>
                          <input value={targetSchema} onChange={(event) => setTargetSchema(event.target.value)}
                            className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs" />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Referenced table")}</span>
                          <input value={targetTable} onChange={(event) => setTargetTable(event.target.value)}
                            className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs" />
                        </label>
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("Referenced columns (comma-separated, same order)")}</span>
                        <input value={targetColumns} onChange={(event) => setTargetColumns(event.target.value)}
                          placeholder="id"
                          className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 font-mono text-xs" />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("On delete")}</span>
                          <select value={onDelete} onChange={(event) => setOnDelete(event.target.value as ForeignKeyAction)}
                            className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs">
                            {foreignKeyActions.map((action) => <option key={action}>{t(action)}</option>)}
                          </select>
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-[10px] text-[var(--muted)]">{t("On update")}</span>
                          <select value={onUpdate} onChange={(event) => setOnUpdate(event.target.value as ForeignKeyAction)}
                            className="w-full rounded-lg border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs">
                            {foreignKeyActions.map((action) => <option key={action}>{t(action)}</option>)}
                          </select>
                        </label>
                      </div>
                    </>
                  )}
                </>
              )}
              <div className="flex justify-end">
                <button onClick={createConstraint} disabled={busy || !constraintName.trim() || (constraintKind === "check" ? !checkExpression.trim() : !constraintColumns.length)}
                  className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-medium text-[var(--accent-contrast)] disabled:opacity-50">
                  {busy ? t("Adding...") : t("Add constraint")}
                </button>
              </div>
            </div>
          )}
          {!structure?.constraints.length ? (
            <p className="p-5 text-xs text-[var(--muted)]">{t("No constraints found.")}</p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {structure.constraints.map((constraint) => (
                <div key={constraint.name} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-[var(--fg-strong)]">{constraint.name}</span>
                      <Badge tone={constraint.kind === "primary" ? "amber" : "neutral"}>
                        {t(constraint.kind)}
                      </Badge>
                    </div>
                    <p className="mt-1 break-all font-mono text-[10px] text-[var(--muted)]">{constraint.definition}</p>
                  </div>
                  <button
                    onClick={() => dropConstraint(constraint)}
                    disabled={busy}
                    aria-label={t("Remove constraint {name}", { name: constraint.name })}
                    className="shrink-0 rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
