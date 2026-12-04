
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Database,
  Download,
  Filter,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import TableRlsPanel from "@/components/table-rls-panel";
import TableStructurePanel from "@/components/table-structure-panel";
import { useI18n } from "@/lib/i18n";

type TableInfo = {
  schema: string;
  name: string;
  type: string;
};

type DatabaseInfo = {
  name: string;
  size?: string;
  size_bytes?: string;
  allow_connections?: boolean;
};

type ColumnInfo = {
  name: string;
  type?: string;
  data_type?: string;
  nullable?: string;
  is_nullable?: string;
  default_value?: string | null;
  column_default?: string | null;
};

type TableData = {
  columns: ColumnInfo[];
  primaryKey?: string[];
  editable?: boolean;
  rows: Record<string, unknown>[];
  total: number;
  limit: number;
  offset: number;
};

type FilterItem = {
  column: string;
  operator: string;
  value: string;
};

type NewColumnDef = {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  unique: boolean;
  defaultValue: string;
};

const emptyColumn = (primaryKey = false): NewColumnDef => ({
  name: primaryKey ? "id" : "",
  type: primaryKey ? "bigserial" : "text",
  nullable: !primaryKey,
  primaryKey,
  unique: false,
  defaultValue: "",
});

const PAGE_SIZE = 50;

const operators = [
  { label: "Equals", value: "eq" },
  { label: "Not equal", value: "neq" },
  { label: "Contains", value: "like" },
  { label: "Greater than", value: "gt" },
  { label: "Less than", value: "lt" },
  { label: "Is null", value: "isnull" },
  { label: "Is not null", value: "notnull" },
];

export default function TableEditorPage() {
  const { t } = useI18n();
  const [databases, setDatabases] = useState<DatabaseInfo[]>([]);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [schemas, setSchemas] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(null);
  const [data, setData] = useState<TableData | null>(null);

  const [loadingDatabases, setLoadingDatabases] = useState(true);
  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [database, setDatabase] = useState("postgres");
  const [schema, setSchema] = useState("public");
  const [tableSearch, setTableSearch] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

  const [activeTab, setActiveTab] = useState<"data" | "definition" | "rls">("data");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<FilterItem[]>([]);
  const [sortColumn, setSortColumn] = useState("");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const [editingCell, setEditingCell] = useState<{
    rowIndex: number;
    column: string;
  } | null>(null);
  const [editValue, setEditValue] = useState("");

  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [showInsert, setShowInsert] = useState(false);
  const [newRow, setNewRow] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const [showCreateTable, setShowCreateTable] = useState(false);
  const [newTable, setNewTable] = useState({ schema: "public", name: "" });
  const [newColumns, setNewColumns] = useState<NewColumnDef[]>([
    emptyColumn(true),
    emptyColumn(false),
  ]);
  const [tableBusy, setTableBusy] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDatabases = useCallback(async () => {
    setLoadingDatabases(true);

    try {
      const response = await fetch("/api/databases", { cache: "no-store" });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Failed to load databases."));
      }

      const list: DatabaseInfo[] = result.databases || [];
      setDatabases(list);

      setDatabase((current) => {
        if (list.some((item) => item.name === current)) return current;

        return (
          list.find((item) => item.name === "postgres")?.name ??
          list[0]?.name ??
          "postgres"
        );
      });
    } catch (err) {
      setError(
        err instanceof Error ? t(err.message) : t("Could not load databases."),
      );
    } finally {
      setLoadingDatabases(false);
    }
  }, [t]);

  const loadTables = useCallback(async (databaseName: string) => {
    setLoadingTables(true);
    setError("");

    try {
      const response = await fetch(
        `/api/tables?database=${encodeURIComponent(databaseName)}`,
        { cache: "no-store" },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Failed to load tables."));
      }

      const list: TableInfo[] = result.tables || [];
      const schemaList: string[] = result.schemas || [];

      setTables(list);
      setSchemas(schemaList);
      setSelectedTable((current) => {
        if (
          current &&
          list.some(
            (item) =>
              item.schema === current.schema && item.name === current.name,
          )
        ) {
          return current;
        }

        return list.find((item) => item.schema === "public") ?? list[0] ?? null;
      });
      setSchema((current) => {
        if (schemaList.includes(current)) return current;
        if (schemaList.includes("public")) return "public";

        return schemaList[0] ?? "public";
      });
    } catch (err) {
      setError(
        err instanceof Error ? t(err.message) : t("Could not load tables."),
      );
    } finally {
      setLoadingTables(false);
    }
  }, [t]);

  const loadData = useCallback(
    async (table: TableInfo, offset = 0, manual = false) => {
      if (manual) setRefreshing(true);
      else setLoadingData(true);

      setError("");

      try {
        const params = new URLSearchParams({
          database,
          schema: table.schema,
          table: table.name,
          limit: String(PAGE_SIZE),
          offset: String(offset),
        });

        const response = await fetch(
          `/api/table-data?${params.toString()}`,
          { cache: "no-store" },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || t("Failed to load table data."));
        }

        setData(result);
        setSelectedRows([]);
        setEditingCell(null);
      } catch (err) {
        setError(
          err instanceof Error ? t(err.message) : t("Could not load table data."),
        );
      } finally {
        setLoadingData(false);
        setRefreshing(false);
      }
    },
    [database, t],
  );

  useEffect(() => {
    loadDatabases();
  }, [loadDatabases]);

  useEffect(() => {
    loadTables(database);
  }, [database, loadTables]);

  useEffect(() => {
    setData(null);
    setFilters([]);
    setSortColumn("");
    setGlobalSearch("");
    setSelectedRows([]);
    setEditingCell(null);

    if (selectedTable) {
      loadData(selectedTable, 0);
    }
  }, [selectedTable, loadData]);

  useEffect(() => {
    setSelectedRows([]);
  }, [globalSearch, filters, sortColumn, sortDirection]);

  function changeDatabase(nextDatabase: string) {
    if (nextDatabase === database) return;

    setError("");
    setMessage("");
    setSelectedTable(null);
    setData(null);
    setSchema("public");
    setDatabase(nextDatabase);
  }

  function changeSchema(nextSchema: string) {
    setSchema(nextSchema);

    const firstTable = tables.find((table) => table.schema === nextSchema);
    setSelectedTable(firstTable ?? null);
  }

  const filteredTables = useMemo(
    () =>
      tables.filter(
        (table) =>
          table.schema === schema &&
          `${table.schema}.${table.name}`
            .toLowerCase()
            .includes(tableSearch.toLowerCase()),
      ),
    [tables, schema, tableSearch],
  );

  const visibleRows = useMemo(() => {
    if (!data) return [];

    let rows = [...data.rows];

    if (globalSearch.trim()) {
      const query = globalSearch.toLowerCase();

      rows = rows.filter((row) =>
        data.columns.some((column) =>
          String(row[column.name] ?? "null")
            .toLowerCase()
            .includes(query),
        ),
      );
    }

    for (const filter of filters) {
      rows = rows.filter((row) => {
        const value = row[filter.column];

        if (filter.operator === "isnull") return value === null;
        if (filter.operator === "notnull") return value !== null;

        const actual = String(value ?? "").toLowerCase();
        const expected = filter.value.toLowerCase();

        switch (filter.operator) {
          case "eq":
            return actual === expected;
          case "neq":
            return actual !== expected;
          case "like":
            return actual.includes(expected);
          case "gt":
            return Number(value) > Number(filter.value);
          case "lt":
            return Number(value) < Number(filter.value);
          default:
            return true;
        }
      });
    }

    if (sortColumn) {
      rows.sort((a, b) => {
        const first = a[sortColumn];
        const second = b[sortColumn];

        const comparison =
          first == null
            ? second == null
              ? 0
              : -1
            : second == null
              ? 1
              : typeof first === "number" && typeof second === "number"
                ? first - second
                : String(first).localeCompare(String(second));

        return sortDirection === "asc" ? comparison : -comparison;
      });
    }

    return rows;
  }, [data, globalSearch, filters, sortColumn, sortDirection]);

  function formatValue(value: unknown) {
    if (value === null || value === undefined) {
      return "NULL";
    }

    if (typeof value === "object") {
      return JSON.stringify(value);
    }

    return String(value);
  }

  function rowKeys(row: Record<string, unknown>) {
    const keys: Record<string, unknown> = {};

    for (const column of data?.primaryKey ?? []) {
      keys[column] = row[column] ?? null;
    }

    return keys;
  }

  function sameRowKey(first: Record<string, unknown>, second: Record<string, unknown>) {
    const primaryKey = data?.primaryKey ?? [];

    return (
      primaryKey.length > 0 &&
      primaryKey.every(
        (column) => String(first[column] ?? "") === String(second[column] ?? ""),
      )
    );
  }

  function startEditing(rowIndex: number, column: string) {
    if (!data?.editable) {
      setError(
        t("This table has no primary key. Add one to edit, insert or delete rows safely."),
      );
      return;
    }

    const value = visibleRows[rowIndex]?.[column];

    setEditingCell({ rowIndex, column });
    setEditValue(value === null || value === undefined ? "" : String(value));
  }

  async function saveCell() {
    if (!editingCell || !selectedTable || !data) return;

    const row = visibleRows[editingCell.rowIndex];

    if (!row) return;

    if (!data.editable) {
      setError(t("This table has no primary key, so cells cannot be edited."));
      return;
    }

    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/table-rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          database,
          schema: selectedTable.schema,
          table: selectedTable.name,
          action: "update",
          values: { [editingCell.column]: editValue === "" ? null : editValue },
          keys: rowKeys(row),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not update the row."));
      }

      setMessage(t(result.message || "Row updated."));
      setEditingCell(null);
      setData((current) =>
        current
          ? {
              ...current,
              rows: current.rows.map((currentRow) =>
                sameRowKey(currentRow, row) ? result.row : currentRow,
              ),
            }
          : current,
      );
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not update the row."));
    } finally {
      setBusy(false);
    }
  }

  function addFilter() {
    if (!data?.columns.length) return;

    setFilters((current) => [
      ...current,
      {
        column: data.columns[0].name,
        operator: "eq",
        value: "",
      },
    ]);
  }

  function updateFilter(
    index: number,
    field: keyof FilterItem,
    value: string,
  ) {
    setFilters((current) =>
      current.map((filter, i) =>
        i === index ? { ...filter, [field]: value } : filter,
      ),
    );
  }

  function toggleRow(index: number) {
    setSelectedRows((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index],
    );
  }

  function toggleAllRows() {
    setSelectedRows((current) =>
      current.length === visibleRows.length
        ? []
        : visibleRows.map((_, index) => index),
    );
  }

  function openInsertDialog() {
    const initial: Record<string, string> = {};

    data?.columns.forEach((column) => {
      initial[column.name] = "";
    });

    setNewRow(initial);
    setShowInsert(true);
  }

  async function insertRow() {
    if (!selectedTable || !data) return;

    const values: Record<string, unknown> = {};

    for (const column of data.columns) {
      const raw = (newRow[column.name] ?? "").trim();

      if (!raw) continue;

      values[column.name] = raw.toUpperCase() === "NULL" ? null : raw;
    }

    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/table-rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          database,
          schema: selectedTable.schema,
          table: selectedTable.name,
          action: "insert",
          values,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not insert the row."));
      }

      setMessage(t(result.message || "Row inserted."));
      setShowInsert(false);
      await loadData(selectedTable, data.offset);
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not insert the row."));
    } finally {
      setBusy(false);
    }
  }

  function openCreateTable() {
    setNewTable({ schema: schemas.includes(schema) ? schema : "public", name: "" });
    setNewColumns([emptyColumn(true), emptyColumn(false)]);
    setShowCreateTable(true);
    setError("");
  }

  function updateColumn(index: number, patch: Partial<NewColumnDef>) {
    setNewColumns((current) =>
      current.map((column, position) =>
        position === index ? { ...column, ...patch } : column,
      ),
    );
  }

  async function createTable() {
    const tableName = newTable.name.trim();

    if (!tableName) {
      setError(t("Enter a table name."));
      return;
    }

    if (newColumns.some((column) => !column.name.trim() || !column.type.trim())) {
      setError(t("Every column needs a name and a type."));
      return;
    }

    setTableBusy(true);
    setError("");

    try {
      const response = await fetch("/api/tables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          database,
          schema: newTable.schema,
          name: tableName,
          columns: newColumns.map((column) => ({
            name: column.name.trim(),
            type: column.type.trim(),
            nullable: column.nullable,
            primaryKey: column.primaryKey,
            unique: column.unique,
            defaultValue: column.defaultValue,
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not create the table."));
      }

      setMessage(t(result.message || "Table created."));
      setShowCreateTable(false);
      setSchema(newTable.schema);
      await loadTables(database);
      setSelectedTable({
        schema: newTable.schema,
        name: tableName,
        type: "BASE TABLE",
      });
      setActiveTab("data");
    } catch (err) {
      setError(
        err instanceof Error ? t(err.message) : t("Could not create the table."),
      );
    } finally {
      setTableBusy(false);
    }
  }

  async function dropTable() {
    if (!selectedTable) return;

    const confirmed = window.confirm(
      t("Drop table {table}?\n\nAll rows and the table definition will be deleted permanently.", { table: `${selectedTable.schema}.${selectedTable.name}` }),
    );

    if (!confirmed) return;

    setTableBusy(true);
    setError("");

    try {
      const params = new URLSearchParams({
        database,
        schema: selectedTable.schema,
        table: selectedTable.name,
      });

      const response = await fetch(`/api/tables?${params.toString()}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Could not drop the table.");
      }

      setMessage(t(result.message || "Table dropped."));
      setSelectedTable(null);
      setData(null);
      await loadTables(database);
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not drop the table."));
    } finally {
      setTableBusy(false);
    }
  }

  async function deleteRows() {
    if (!selectedTable || !data) return;

    if (!data.editable) {
      setError(t("This table has no primary key, so rows cannot be deleted."));
      return;
    }

    const rows = selectedRows
      .map((index) => visibleRows[index])
      .filter(Boolean) as Record<string, unknown>[];

    if (!rows.length) return;

    const confirmed = window.confirm(
      t("Delete {count} selected rows?\n\nThis action cannot be undone.", { count: rows.length }),
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/table-rows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          database,
          schema: selectedTable.schema,
          table: selectedTable.name,
          action: "delete",
          rows: rows.map(rowKeys),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Could not delete rows.");
      }

      setMessage(t(result.message || "Rows deleted."));
      setSelectedRows([]);
      await loadData(selectedTable, data.offset);
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not delete rows."));
    } finally {
      setBusy(false);
    }
  }

  function exportCSV() {
    if (!data) return;

    const headers = data.columns.map((column) => column.name);

    const escapeCSV = (value: unknown) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csv = [
      headers.map(escapeCSV).join(","),
      ...visibleRows.map((row) =>
        headers.map((header) => escapeCSV(row[header])).join(","),
      ),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedTable?.name || "table"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function changePage(direction: number) {
    if (!selectedTable || !data) return;

    const nextOffset = Math.max(0, data.offset + direction * PAGE_SIZE);
    loadData(selectedTable, nextOffset);
  }

  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / PAGE_SIZE))
    : 1;

  const currentPage = data
    ? Math.floor(data.offset / PAGE_SIZE) + 1
    : 1;

  return (
    <AppShell>
      <div className="flex min-h-[calc(100dvh-68px)] flex-col bg-[var(--bg)] text-[var(--fg-strong)] lg:flex-row">
      {/* TABLE SIDEBAR */}
      <aside className="hidden w-[260px] shrink-0 flex-col border-r border-[var(--border-3)] bg-[var(--row)] lg:flex">
        <div className="border-b border-[var(--border-3)] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Database size={18} className="text-[var(--accent)]" />
            <span className="text-sm font-semibold">{t("Table Editor")}</span>
          </div>

          <label className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-3)]">
            {t("Database")}
          </label>

          <select
            value={database}
            onChange={(event) => changeDatabase(event.target.value)}
            disabled={loadingDatabases}
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs text-[var(--fg-strong)] outline-none focus:border-[var(--accent)]/60 disabled:opacity-50"
          >
            {databases.length === 0 && (
              <option value={database}>{database}</option>
            )}
            {databases.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>

          <label className="mb-2 mt-4 block text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-3)]">
            {t("Schema")}
          </label>

          <select
            value={schema}
            onChange={(event) => changeSchema(event.target.value)}
            disabled={schemas.length === 0}
            className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs text-[var(--fg-strong)] outline-none focus:border-[var(--accent)]/60 disabled:opacity-50"
          >
            {schemas.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between px-4 pb-2 pt-5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            {t("Tables")}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={openCreateTable}
              title={t("Create table")}
              className="flex items-center gap-1 text-[10px] font-medium text-[var(--accent)] hover:text-[var(--accent-soft)]"
            >
              <Plus size={12} /> {t("New")}
            </button>
            <button
              onClick={() => loadTables(database)}
              title={t("Refresh tables")}
              className="text-[var(--muted)] hover:text-[var(--fg-strong)]"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        </div>

        <div className="px-3 pb-3">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-3)]"
            />
            <input
              value={tableSearch}
              onChange={(event) => setTableSearch(event.target.value)}
              placeholder={t("Find a table...")}
              className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] py-2 pl-8 pr-2 text-xs outline-none focus:border-[var(--accent)]/60"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2">
          {loadingTables && (
            <p className="p-3 text-xs text-[var(--muted)]">{t("Loading...")}</p>
          )}

          {filteredTables.map((table) => {
            const active =
              selectedTable?.name === table.name &&
              selectedTable?.schema === table.schema;

            return (
              <button
                key={`${table.schema}.${table.name}`}
                onClick={() => {
                  setSelectedTable(table);
                  setActiveTab("data");
                }}
                className={`mb-1 flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-xs transition ${
                  active
                    ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                    : "text-[var(--text-2)] hover:bg-[var(--hover)]"
                }`}
              >
                <Table2 size={15} />
                <span className="truncate">{table.name}</span>
                {active && <span className="ml-auto">•</span>}
              </button>
            );
          })}

          {!loadingTables && filteredTables.length === 0 && (
            <p className="p-3 text-center text-xs text-[var(--muted-3)]">
              {t("No tables found")}
            </p>
          )}
        </div>

        <div className="border-t border-[var(--border-3)] p-4 text-[10px] text-[var(--muted-3)]">
          {t("PostgreSQL Manager")}
          <div className="mt-1 text-[var(--accent)]">{t("Connected to local server")}</div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="min-w-0 flex-1">
        {/* TOP HEADER */}
        <header className="flex flex-col items-stretch gap-2 border-b border-[var(--border-3)] px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-0">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <span className="hidden text-[var(--muted)] sm:inline">{schema}</span>
            <ChevronRight
              size={13}
              className="hidden text-[var(--muted-3)] sm:block"
            />
            <span className="truncate font-semibold">
              {selectedTable?.name || t("Select a table")}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap sm:gap-2">
            <select
              value={
                selectedTable
                  ? `${selectedTable.schema}.${selectedTable.name}`
                  : ""
              }
              onChange={(event) => {
                const table = tables.find(
                  (item) =>
                    `${item.schema}.${item.name}` === event.target.value,
                );

                if (table) {
                  setSelectedTable(table);
                  setActiveTab("data");
                }
              }}
              className="min-w-0 max-w-[150px] flex-1 rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-2 py-2 text-xs lg:hidden sm:flex-none"
            >
              <option value="">{t("Tables...")}</option>
              {filteredTables.map((table) => (
                <option
                  key={`${table.schema}.${table.name}`}
                  value={`${table.schema}.${table.name}`}
                >
                  {table.name}
                </option>
              ))}
            </select>

            <button
              onClick={openCreateTable}
              aria-label={t("Create table")}
              className="flex items-center gap-1.5 rounded-md border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-2 text-xs font-medium text-[var(--accent-soft)] hover:bg-[var(--accent)]/20"
            >
              <Plus size={13} />
              <span className="hidden sm:inline">{t("New table")}</span>
            </button>

            <button
              onClick={dropTable}
              disabled={!selectedTable || tableBusy}
              title={t("Drop table")}
              aria-label={t("Drop table")}
              className="rounded-md border border-red-500/30 p-2 text-red-400 hover:bg-red-500/10 disabled:opacity-40"
            >
              <Trash2 size={14} />
            </button>

            <button
              onClick={() =>
                selectedTable &&
                loadData(selectedTable, data?.offset ?? 0, true)
              }
              disabled={!selectedTable || refreshing}
              title={t("Refresh data")}
              aria-label={t("Refresh data")}
              className="rounded-md border border-[var(--border-2)] p-2 text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-40"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
            </button>

            <button
              onClick={exportCSV}
              disabled={!data}
              aria-label={t("Export rows as CSV")}
              className="flex items-center gap-2 rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] hover:bg-[var(--hover)] disabled:opacity-40"
            >
              <Download size={13} />
              <span className="hidden sm:inline">{t("Export")}</span>
            </button>

            <button
              onClick={openInsertDialog}
              disabled={!data}
              aria-label={t("Insert row")}
              className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:bg-[var(--accent-hover)] disabled:opacity-40"
            >
              <Plus size={14} />
              <span className="hidden sm:inline">{t("Insert")}</span>
            </button>
          </div>
        </header>

        <div className="min-w-0 p-3 sm:p-5 lg:p-7">
          {/* TITLE */}
          <div className="mb-5">
            <h1 className="text-xl font-semibold">
              {selectedTable?.name || t("Table Editor")}
            </h1>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {selectedTable
                ? t("{table} · {count} rows", { table: `${selectedTable.schema}.${selectedTable.name}`, count: data?.total ?? "—" })
                : t("Select a table to explore its data.")}
            </p>
          </div>

          {/* ERROR / SUCCESS */}
          {error && (
            <div className="mb-4 flex items-start justify-between gap-3 rounded-md border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">
              <span>{error}</span>
              <button onClick={() => setError("")}>
                <X size={14} />
              </button>
            </div>
          )}

          {message && (
            <div className="mb-4 flex items-center justify-between rounded-md border border-[var(--accent)]/20 bg-[var(--accent)]/10 p-3 text-xs text-[var(--accent)]">
              {message}
              <button onClick={() => setMessage("")}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* TABS */}
          <div className="mb-4 flex items-center gap-4 overflow-x-auto border-b border-[var(--border-3)] sm:gap-5">
            <button
              onClick={() => setActiveTab("data")}
              className={`shrink-0 whitespace-nowrap border-b-2 px-1 pb-3 text-xs font-medium ${
                activeTab === "data"
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--muted)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Table2 size={14} />
                {t("Data")}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("definition")}
              className={`shrink-0 whitespace-nowrap border-b-2 px-1 pb-3 text-xs font-medium ${
                activeTab === "definition"
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--muted)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Columns3 size={14} />
                {t("Structure")}
              </span>
            </button>

            <button
              onClick={() => setActiveTab("rls")}
              className={`shrink-0 whitespace-nowrap border-b-2 px-1 pb-3 text-xs font-medium ${
                activeTab === "rls"
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--muted)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Shield size={14} />
                {t("RLS & Policies")}
              </span>
            </button>
          </div>

          {activeTab === "data" && (
            <>
              {/* TOOLBAR */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      size={13}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-3)]"
                    />
                    <input
                      value={globalSearch}
                      onChange={(event) =>
                        setGlobalSearch(event.target.value)
                      }
                      placeholder={t("Search rows...")}
                      className="w-[210px] rounded-md border border-[var(--border-2)] bg-[var(--panel)] py-2 pl-8 pr-3 text-xs outline-none focus:border-[var(--accent)]/60"
                    />
                  </div>

                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition ${
                      showFilters || filters.length
                        ? "border-[var(--accent)]/50 text-[var(--accent)]"
                        : "border-[var(--border-2)] text-[var(--text-2)] hover:bg-[var(--hover)]"
                    }`}
                  >
                    <Filter size={13} />
                    {t("Filters")}
                    {filters.length > 0 && (
                      <span className="rounded bg-[var(--accent)]/20 px-1.5 text-[var(--accent)]">
                        {filters.length}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      if (!data?.columns.length) return;

                      setSortColumn((current) =>
                        current || data.columns[0].name,
                      );
                      setSortDirection((current) =>
                        current === "asc" ? "desc" : "asc",
                      );
                    }}
                    className="flex items-center gap-2 rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] hover:bg-[var(--hover)]"
                  >
                    <ArrowDownUp size={13} />
                    {t("Sort")}
                  </button>

                  <button
                    onClick={() => {
                      setFilters([]);
                      setGlobalSearch("");
                      setSortColumn("");
                    }}
                    className="rounded-md px-2 py-2 text-xs text-[var(--muted)] hover:text-[var(--fg-strong)]"
                  >
                    {t("Reset")}
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Activity size={13} className="text-[var(--accent)]" />
                  {t("{count} rows shown", { count: visibleRows.length })}
                </div>
              </div>

              {data && !data.editable && (
                <div className="mb-3 flex items-start gap-2 rounded-md border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-300">
                  <KeyRound size={14} className="mt-0.5 shrink-0" />
                  <span>
                    {t("This table has no primary key. Cells, rows and selection are read-only here because updates and deletes cannot be matched safely. Add a primary key in the SQL Editor to enable editing.")}
                  </span>
                </div>
              )}

              {/* FILTER PANEL */}
              {showFilters && (
                <div className="mb-4 rounded-lg border border-[var(--border-2)] bg-[var(--panel)] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold">{t("Filters")}</span>
                    <button
                      onClick={addFilter}
                      className="flex items-center gap-1 text-xs text-[var(--accent)]"
                    >
                      <Plus size={13} />
                      {t("Add filter")}
                    </button>
                  </div>

                  {filters.map((filter, index) => (
                    <div
                      key={index}
                      className="mb-2 flex flex-wrap items-center gap-2"
                    >
                      <select
                        value={filter.column}
                        onChange={(event) =>
                          updateFilter(index, "column", event.target.value)
                        }
                        className="rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs"
                      >
                        {data?.columns.map((column) => (
                          <option key={column.name} value={column.name}>
                            {column.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={filter.operator}
                        onChange={(event) =>
                          updateFilter(index, "operator", event.target.value)
                        }
                        className="rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs"
                      >
                        {operators.map((operator) => (
                          <option
                            key={operator.value}
                            value={operator.value}
                          >
                            {operator.label}
                          </option>
                        ))}
                      </select>

                      {!["isnull", "notnull"].includes(filter.operator) && (
                        <input
                          value={filter.value}
                          onChange={(event) =>
                            updateFilter(index, "value", event.target.value)
                          }
                          placeholder={t("Value")}
                          className="min-w-[120px] rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2 text-xs outline-none"
                        />
                      )}

                      <button
                        onClick={() =>
                          setFilters((current) =>
                            current.filter((_, i) => i !== index),
                          )
                        }
                        className="p-2 text-[var(--muted)] hover:text-red-400"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}

                  {filters.length === 0 && (
                    <p className="text-xs text-[var(--muted-3)]">
                      {t("No filters added.")}
                    </p>
                  )}
                </div>
              )}

              {/* SELECTED ROW ACTION */}
              {selectedRows.length > 0 && (
                <div className="mb-3 flex items-center justify-between rounded-md border border-[var(--accent)]/20 bg-[var(--accent)]/5 p-3">
                  <span className="text-xs text-[var(--accent)]">
                    {t("{count} rows selected", { count: selectedRows.length })}
                  </span>

                  <button
                    onClick={deleteRows}
                    disabled={busy || !data?.editable}
                    className="flex items-center gap-2 rounded-md border border-red-500/20 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 size={13} />
                    {busy ? t("Deleting...") : t("Delete selected")}
                  </button>
                </div>
              )}

              {/* DATA GRID */}
              <div className="overflow-hidden rounded-lg border border-[var(--border-2)] bg-[var(--panel)]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max text-left text-xs">
                    <thead className="bg-[var(--panel-2)]">
                      <tr>
                        <th className="sticky left-0 z-10 w-12 border-b border-r border-[var(--border-2)] bg-[var(--panel-2)] px-3 py-3">
                          <input
                            type="checkbox"
                            checked={
                              visibleRows.length > 0 &&
                              selectedRows.length === visibleRows.length
                            }
                            onChange={toggleAllRows}
                            disabled={!data?.editable}
                            className="accent-[#3ecf8e] disabled:opacity-30"
                          />
                        </th>

                        <th className="border-b border-[var(--border-2)] px-3 py-3 text-[10px] font-medium text-[var(--muted-3)]">
                          #
                        </th>

                        {data?.columns.map((column) => (
                          <th
                            key={column.name}
                            className="border-b border-[var(--border-2)] px-5 py-3"
                          >
                            <button
                              onClick={() => {
                                if (sortColumn === column.name) {
                                  setSortDirection((current) =>
                                    current === "asc" ? "desc" : "asc",
                                  );
                                } else {
                                  setSortColumn(column.name);
                                  setSortDirection("asc");
                                }
                              }}
                              className="flex items-center gap-2 text-left"
                            >
                              <span className="font-semibold text-[var(--fg)]">
                                {column.name}
                              </span>
                              {data?.primaryKey?.includes(column.name) && (
                                <KeyRound
                                  size={10}
                                  className="text-[var(--accent)]"
                                  aria-label={t("Primary key")}
                                />
                              )}
                              <span className="text-[10px] font-normal text-[var(--muted-3)]">
                                {column.type || column.data_type || ""}
                              </span>

                              {sortColumn === column.name &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp
                                    size={12}
                                    className="text-[var(--accent)]"
                                  />
                                ) : (
                                  <ArrowDown
                                    size={12}
                                    className="text-[var(--accent)]"
                                  />
                                ))}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[var(--border-3)]">
                      {loadingData && (
                        <tr>
                          <td
                            colSpan={(data?.columns.length || 0) + 2}
                            className="px-5 py-16 text-center text-xs text-[var(--muted)]"
                          >
                            <RefreshCw
                              size={18}
                              className="mx-auto mb-3 animate-spin"
                            />
                            {t("Loading rows...")}
                          </td>
                        </tr>
                      )}

                      {!loadingData &&
                        visibleRows.map((row, rowIndex) => (
                          <tr
                            key={`${data?.offset || 0}-${rowIndex}`}
                            className="group hover:bg-[var(--panel-2)]"
                          >
                            <td className="sticky left-0 z-[1] border-r border-[var(--border-3)] bg-[var(--panel)] px-3 py-3 group-hover:bg-[var(--panel-2)]">
                              <input
                                type="checkbox"
                                checked={selectedRows.includes(rowIndex)}
                                onChange={() => toggleRow(rowIndex)}
                                disabled={!data?.editable}
                                className="accent-[#3ecf8e] disabled:opacity-30"
                              />
                            </td>

                            <td className="px-3 py-3 text-[10px] text-[var(--muted-3)]">
                              {(data?.offset || 0) + rowIndex + 1}
                            </td>

                            {data?.columns.map((column) => (
                              <td
                                key={column.name}
                                onDoubleClick={() =>
                                  startEditing(rowIndex, column.name)
                                }
                                className="min-w-[150px] max-w-[320px] cursor-cell border-r border-[var(--border-3)] px-5 py-3 text-[var(--text-2)]"
                                title={
                                  data?.editable
                                    ? t("Double click to edit. Leave empty to set NULL.")
                                    : t("Read-only: table has no primary key")
                                }
                              >
                                {editingCell?.rowIndex === rowIndex &&
                                editingCell?.column === column.name ? (
                                  <input
                                    autoFocus
                                    value={editValue}
                                    disabled={busy}
                                    onChange={(event) =>
                                      setEditValue(event.target.value)
                                    }
                                    onFocus={(event) =>
                                      event.currentTarget.select()
                                    }
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") saveCell();
                                      if (event.key === "Escape") {
                                        setEditingCell(null);
                                      }
                                    }}
                                    className="w-full rounded border border-[var(--accent)] bg-[var(--bg)] px-2 py-1 text-xs outline-none disabled:opacity-60"
                                  />
                                ) : (
                                  <span
                                    className={
                                      row[column.name] === null
                                        ? "italic text-[var(--muted-3)]"
                                        : ""
                                    }
                                  >
                                    {formatValue(row[column.name])}
                                  </span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}

                      {!loadingData && visibleRows.length === 0 && (
                        <tr>
                          <td
                            colSpan={(data?.columns.length || 0) + 2}
                            className="px-5 py-16 text-center text-xs text-[var(--muted)]"
                          >
                            {t("No rows found.")}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* PAGINATION */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-2)] px-4 py-3">
                  <div className="text-[11px] text-[var(--muted)]">
                    {data
                      ? t("{count} total rows · Page {page} of {pages}", { count: data.total, page: currentPage, pages: totalPages })
                      : t("No data")}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => changePage(-1)}
                      disabled={!data || data.offset === 0 || loadingData}
                      className="rounded-md border border-[var(--border-2)] p-2 text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-30"
                    >
                      <ChevronLeft size={14} />
                    </button>

                    <button
                      onClick={() => changePage(1)}
                      disabled={
                        !data ||
                        data.offset + PAGE_SIZE >= data.total ||
                        loadingData
                      }
                      className="rounded-md border border-[var(--border-2)] p-2 text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-30"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === "definition" && selectedTable && (
            <TableStructurePanel
              database={database}
              schema={selectedTable.schema}
              table={selectedTable.name}
              onChanged={() =>
                loadData(selectedTable, data?.offset ?? 0, true)
              }
            />
          )}

          {activeTab === "rls" && selectedTable && (
            <TableRlsPanel
              database={database}
              schema={selectedTable.schema}
              table={selectedTable.name}
            />
          )}

          {activeTab !== "data" && !selectedTable && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--panel)] p-8 text-center text-xs text-[var(--muted)]">
              {t("Select a table to manage its structure and row-level security.")}
            </div>
          )}
        </div>
      </div>
      </div>

      {/* CREATE TABLE MODAL */}
      {showCreateTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[var(--border-2)] bg-[var(--panel)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-2)] p-5">
              <div>
                <h2 className="text-base font-semibold">{t("Create table")}</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {t("New table in")} {database} · {newTable.schema}
                </p>
              </div>

              <button
                onClick={() => setShowCreateTable(false)}
                className="text-[var(--muted)] hover:text-[var(--fg-strong)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-[var(--text-2)]">
                    {t("Schema")}
                  </span>
                  <select
                    value={newTable.schema}
                    onChange={(event) =>
                      setNewTable((current) => ({
                        ...current,
                        schema: event.target.value,
                      }))
                    }
                    className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]/60"
                  >
                    {schemas.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-[var(--text-2)]">
                    {t("Table name")}
                  </span>
                  <input
                    autoFocus
                    value={newTable.name}
                    onChange={(event) =>
                      setNewTable((current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                    placeholder="orders"
                    className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]/60"
                  />
                </label>
              </div>

              <div className="rounded-md border border-[var(--border-2)]">
                <div className="flex items-center justify-between border-b border-[var(--border-2)] px-3 py-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                    {t("Columns")}
                  </span>
                  <button
                    onClick={() =>
                      setNewColumns((current) => [...current, emptyColumn()])
                    }
                    className="flex items-center gap-1 text-[11px] text-[var(--accent)]"
                  >
                    <Plus size={12} /> {t("Add column")}
                  </button>
                </div>

                <div className="space-y-3 p-3">
                  {newColumns.map((column, index) => (
                    <div
                      key={index}
                      className="grid gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 sm:grid-cols-[1.2fr_1fr_auto]"
                    >
                      <input
                        value={column.name}
                        onChange={(event) =>
                          updateColumn(index, { name: event.target.value })
                        }
                        placeholder="column_name"
                        className="rounded border border-[var(--border-2)] bg-[var(--panel)] px-2.5 py-2 text-xs outline-none focus:border-[var(--accent)]/60"
                      />

                      <input
                        value={column.type}
                        list="pg-column-types"
                        onChange={(event) =>
                          updateColumn(index, { type: event.target.value })
                        }
                        placeholder="text"
                        className="rounded border border-[var(--border-2)] bg-[var(--panel)] px-2.5 py-2 text-xs outline-none focus:border-[var(--accent)]/60"
                      />

                      <button
                        onClick={() =>
                          setNewColumns((current) =>
                            current.filter((_, position) => position !== index),
                          )
                        }
                        disabled={newColumns.length === 1}
                        className="justify-self-end rounded border border-[var(--border-2)] p-2 text-[var(--muted)] hover:text-red-400 disabled:opacity-30"
                        title={t("Remove column")}
                      >
                        <Trash2 size={13} />
                      </button>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted-2)] sm:col-span-3">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={column.primaryKey}
                            onChange={(event) =>
                              updateColumn(index, {
                                primaryKey: event.target.checked,
                                nullable: event.target.checked
                                  ? false
                                  : column.nullable,
                              })
                            }
                            className="accent-[#3ecf8e]"
                          />
                          {t("Primary key")}
                        </label>

                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={column.nullable}
                            disabled={column.primaryKey}
                            onChange={(event) =>
                              updateColumn(index, {
                                nullable: event.target.checked,
                              })
                            }
                            className="accent-[#3ecf8e] disabled:opacity-40"
                          />
                          {t("Nullable")}
                        </label>

                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={column.unique}
                            onChange={(event) =>
                              updateColumn(index, { unique: event.target.checked })
                            }
                            className="accent-[#3ecf8e]"
                          />
                          {t("Unique")}
                        </label>

                        <input
                          value={column.defaultValue}
                          onChange={(event) =>
                            updateColumn(index, {
                              defaultValue: event.target.value,
                            })
                          }
                          placeholder={t("Default: now(), 0, 'text'")}
                          className="min-w-[180px] flex-1 rounded border border-[var(--border-2)] bg-[var(--panel)] px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-[var(--accent)]/60"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <datalist id="pg-column-types">
                {[
                  "bigserial",
                  "serial",
                  "bigint",
                  "integer",
                  "smallint",
                  "text",
                  "varchar(255)",
                  "numeric(10,2)",
                  "boolean",
                  "uuid",
                  "jsonb",
                  "timestamp with time zone",
                  "date",
                  "time",
                  "bytea",
                  "inet",
                ].map((type) => (
                  <option key={type} value={type} />
                ))}
              </datalist>

              {error && (
                <p className="rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-xs text-red-400">
                  {error}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--border-2)] p-5">
              <button
                onClick={() => setShowCreateTable(false)}
                className="rounded-md border border-[var(--border-2)] px-4 py-2.5 text-xs text-[var(--text-2)]"
              >
                {t("Cancel")}
              </button>

              <button
                onClick={createTable}
                disabled={tableBusy}
                className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-50"
              >
                <Plus size={14} />
                {tableBusy ? t("Creating...") : t("Create table")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSERT MODAL */}
      {showInsert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--border-2)] bg-[var(--panel)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-2)] p-5">
              <div>
                <h2 className="text-base font-semibold">{t("Insert row")}</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {t("Add a new row to")} {selectedTable?.name}
                </p>
              </div>

              <button
                onClick={() => setShowInsert(false)}
                className="text-[var(--muted)] hover:text-[var(--fg-strong)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <p className="rounded-md border border-[var(--border-2)] bg-[var(--bg)] p-3 text-[11px] leading-relaxed text-[var(--muted)]">
                {t("Leave a field blank to use its default value. Type")}{" "}
                <span className="font-mono text-[var(--text-2)]">NULL</span> {t("to insert an explicit NULL value.")}
              </p>

              {data?.columns.map((column) => (
                <div key={column.name}>
                  <label className="mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-2)]">
                    <span>{column.name}</span>
                    <span className="font-normal text-[var(--muted-3)]">
                      {column.type || column.data_type}
                    </span>
                    {(column.nullable || column.is_nullable) === "YES" && (
                      <span className="rounded border border-[var(--border-2)] px-1.5 py-0.5 text-[9px] uppercase text-[var(--muted)]">
                        {t("nullable")}
                      </span>
                    )}
                  </label>

                  <input
                    value={newRow[column.name] || ""}
                    onChange={(event) =>
                      setNewRow((current) => ({
                        ...current,
                        [column.name]: event.target.value,
                      }))
                    }
                    placeholder={
                      column.default_value || column.column_default
                        ? `${t("Default")}: ${column.default_value || column.column_default}`
                        : t("NULL / value")
                    }
                    className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]/60"
                  />

                  {(column.default_value || column.column_default) && (
                    <p className="mt-1 truncate text-[10px] text-[var(--muted-3)]">
                      {t("Default")}:{" "}
                      <span className="font-mono">
                        {column.default_value || column.column_default}
                      </span>
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--border-2)] p-5">
              <button
                onClick={() => setShowInsert(false)}
                className="rounded-md border border-[var(--border-2)] px-4 py-2.5 text-xs text-[var(--text-2)]"
              >
                {t("Cancel")}
              </button>

              <button
                onClick={insertRow}
                disabled={busy}
                className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-50"
              >
                <Plus size={14} />
                {busy ? t("Inserting...") : t("Insert row")}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
