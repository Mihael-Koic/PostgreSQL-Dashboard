
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Copy,
  Database,
  Download,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Table2,
  Trash2,
  X,
  Code2,
  FileSpreadsheet,
  MoreHorizontal,
} from "lucide-react";

type TableInfo = {
  schema: string;
  name: string;
  type: string;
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
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(null);
  const [data, setData] = useState<TableData | null>(null);

  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [database, setDatabase] = useState("postgres");
  const [schema, setSchema] = useState("public");
  const [tableSearch, setTableSearch] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

  const [activeTab, setActiveTab] = useState<"data" | "definition">("data");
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

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadTables = useCallback(async () => {
    setLoadingTables(true);
    setError("");

    try {
      const response = await fetch("/api/tables", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to load tables.");
      }

      const list: TableInfo[] = result.tables || [];
      setTables(list);

      setSelectedTable((current) => {
        if (
          current &&
          list.some(
            (item) =>
              item.schema === current.schema &&
              item.name === current.name,
          )
        ) {
          return current;
        }

        return list[0] || null;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load tables.",
      );
    } finally {
      setLoadingTables(false);
    }
  }, []);

  const loadData = useCallback(
    async (table: TableInfo, manual = false) => {
      if (manual) setRefreshing(true);
      else setLoadingData(true);

      setError("");

      try {
        const params = new URLSearchParams({
          database,
          schema: table.schema,
          table: table.name,
          limit: String(PAGE_SIZE),
          offset: String(data?.offset || 0),
        });

        const response = await fetch(
          `/api/table-data?${params.toString()}`,
          { cache: "no-store" },
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Failed to load table data.");
        }

        setData(result);
        setSelectedRows([]);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load table data.",
        );
      } finally {
        setLoadingData(false);
        setRefreshing(false);
      }
    },
    [database, data?.offset],
  );

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    if (selectedTable) {
      setData(null);
      setFilters([]);
      setSortColumn("");
      setGlobalSearch("");
      loadData(selectedTable);
    } else {
      setData(null);
    }
  }, [selectedTable, loadData]);

  const filteredTables = useMemo(
    () =>
      tables.filter((table) =>
        `${table.schema}.${table.name}`
          .toLowerCase()
          .includes(tableSearch.toLowerCase()),
      ),
    [tables, tableSearch],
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

  function startEditing(rowIndex: number, column: string) {
    const value = visibleRows[rowIndex]?.[column];

    setEditingCell({ rowIndex, column });
    setEditValue(value === null || value === undefined ? "" : String(value));
  }

  async function saveCell() {
    if (!editingCell || !selectedTable) return;

    setError(
      "Spremanje ćelija još nije povezano s UPDATE API-jem. Sljedeći korak je povezivanje uređivanja s PostgreSQL bazom.",
    );
    setEditingCell(null);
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
    setError(
      "Dodavanje redaka još nije povezano s INSERT API-jem. Sljedeći korak je povezivanje forme s PostgreSQL bazom.",
    );
    setShowInsert(false);
  }

  async function deleteRows() {
    setError(
      "Brisanje redaka još nije povezano s DELETE API-jem. Neće se izvršiti nikakva promjena u bazi.",
    );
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

    const params = new URLSearchParams({
      database,
      schema: selectedTable.schema,
      table: selectedTable.name,
      limit: String(PAGE_SIZE),
      offset: String(nextOffset),
    });

    setLoadingData(true);

    fetch(`/api/table-data?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Failed to load page.");
        }

        setData(result);
        setSelectedRows([]);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Page load failed.");
      })
      .finally(() => setLoadingData(false));
  }

  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / PAGE_SIZE))
    : 1;

  const currentPage = data
    ? Math.floor(data.offset / PAGE_SIZE) + 1
    : 1;

  return (
    <div className="flex min-h-screen bg-[#111318] text-white">
      {/* TABLE SIDEBAR */}
      <aside className="flex w-[260px] shrink-0 flex-col border-r border-[#292d35] bg-[#171a20]">
        <div className="border-b border-[#292d35] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Database size={18} className="text-[#3ecf8e]" />
            <span className="text-sm font-semibold">Table Editor</span>
          </div>

          <label className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-[#68717e]">
            Database
          </label>

          <div className="flex items-center justify-between rounded-md border border-[#303641] bg-[#111318] px-3 py-2.5 text-xs">
            <span>{database}</span>
            <ChevronDown size={14} className="text-[#858d9a]" />
          </div>

          <label className="mb-2 mt-4 block text-[10px] font-semibold uppercase tracking-wider text-[#68717e]">
            Schema
          </label>

          <div className="flex items-center justify-between rounded-md border border-[#303641] bg-[#111318] px-3 py-2.5 text-xs">
            <span>{schema}</span>
            <ChevronDown size={14} className="text-[#858d9a]" />
          </div>
        </div>

        <div className="flex items-center justify-between px-4 pb-2 pt-5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#858d9a]">
            Tables
          </span>
          <button
            onClick={loadTables}
            title="Refresh tables"
            className="text-[#858d9a] hover:text-white"
          >
            <RefreshCw size={13} />
          </button>
        </div>

        <div className="px-3 pb-3">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#68717e]"
            />
            <input
              value={tableSearch}
              onChange={(event) => setTableSearch(event.target.value)}
              placeholder="Find a table..."
              className="w-full rounded-md border border-[#303641] bg-[#111318] py-2 pl-8 pr-2 text-xs outline-none focus:border-[#3ecf8e]/60"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2">
          {loadingTables && (
            <p className="p-3 text-xs text-[#858d9a]">Loading...</p>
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
                    ? "bg-[#3ecf8e]/10 text-[#3ecf8e]"
                    : "text-[#c5cad2] hover:bg-[#252932]"
                }`}
              >
                <Table2 size={15} />
                <span className="truncate">{table.name}</span>
                {active && <span className="ml-auto">•</span>}
              </button>
            );
          })}

          {!loadingTables && filteredTables.length === 0 && (
            <p className="p-3 text-center text-xs text-[#68717e]">
              No tables found
            </p>
          )}
        </div>

        <div className="border-t border-[#292d35] p-4 text-[10px] text-[#68717e]">
          PostgreSQL Manager
          <div className="mt-1 text-[#3ecf8e]">Connected to local server</div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1">
        {/* TOP HEADER */}
        <header className="flex h-[60px] items-center justify-between border-b border-[#292d35] px-5">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#858d9a]">public</span>
            <ChevronRight size={13} className="text-[#555d69]" />
            <span className="font-semibold">
              {selectedTable?.name || "Select a table"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                selectedTable && loadData(selectedTable, true)
              }
              disabled={!selectedTable || refreshing}
              title="Refresh data"
              className="rounded-md border border-[#303641] p-2 text-[#858d9a] hover:bg-[#252932] disabled:opacity-40"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
            </button>

            <button
              onClick={exportCSV}
              disabled={!data}
              className="flex items-center gap-2 rounded-md border border-[#303641] px-3 py-2 text-xs text-[#c5cad2] hover:bg-[#252932] disabled:opacity-40"
            >
              <Download size={13} />
              Export
            </button>

            <button
              onClick={openInsertDialog}
              disabled={!data}
              className="flex items-center gap-2 rounded-md bg-[#3ecf8e] px-3 py-2 text-xs font-semibold text-[#10251c] hover:bg-[#35b87d] disabled:opacity-40"
            >
              <Plus size={14} />
              Insert
            </button>
          </div>
        </header>

        <div className="p-5 sm:p-7">
          {/* TITLE */}
          <div className="mb-5">
            <h1 className="text-xl font-semibold">
              {selectedTable?.name || "Table Editor"}
            </h1>
            <p className="mt-1 text-xs text-[#858d9a]">
              {selectedTable
                ? `${selectedTable.schema}.${selectedTable.name} · ${data?.total ?? "—"} rows`
                : "Select a table to explore its data."}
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
            <div className="mb-4 flex items-center justify-between rounded-md border border-[#3ecf8e]/20 bg-[#3ecf8e]/10 p-3 text-xs text-[#3ecf8e]">
              {message}
              <button onClick={() => setMessage("")}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* TABS */}
          <div className="mb-4 flex items-center gap-5 border-b border-[#292d35]">
            <button
              onClick={() => setActiveTab("data")}
              className={`border-b-2 px-1 pb-3 text-xs font-medium ${
                activeTab === "data"
                  ? "border-[#3ecf8e] text-[#3ecf8e]"
                  : "border-transparent text-[#858d9a]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Table2 size={14} />
                Data
              </span>
            </button>

            <button
              onClick={() => setActiveTab("definition")}
              className={`border-b-2 px-1 pb-3 text-xs font-medium ${
                activeTab === "definition"
                  ? "border-[#3ecf8e] text-[#3ecf8e]"
                  : "border-transparent text-[#858d9a]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Columns3 size={14} />
                Definition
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
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#68717e]"
                    />
                    <input
                      value={globalSearch}
                      onChange={(event) =>
                        setGlobalSearch(event.target.value)
                      }
                      placeholder="Search rows..."
                      className="w-[210px] rounded-md border border-[#303641] bg-[#191c23] py-2 pl-8 pr-3 text-xs outline-none focus:border-[#3ecf8e]/60"
                    />
                  </div>

                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition ${
                      showFilters || filters.length
                        ? "border-[#3ecf8e]/50 text-[#3ecf8e]"
                        : "border-[#303641] text-[#c5cad2] hover:bg-[#252932]"
                    }`}
                  >
                    <Filter size={13} />
                    Filters
                    {filters.length > 0 && (
                      <span className="rounded bg-[#3ecf8e]/20 px-1.5 text-[#3ecf8e]">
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
                    className="flex items-center gap-2 rounded-md border border-[#303641] px-3 py-2 text-xs text-[#c5cad2] hover:bg-[#252932]"
                  >
                    <ArrowDownUp size={13} />
                    Sort
                  </button>

                  <button
                    onClick={() => {
                      setFilters([]);
                      setGlobalSearch("");
                      setSortColumn("");
                    }}
                    className="rounded-md px-2 py-2 text-xs text-[#858d9a] hover:text-white"
                  >
                    Reset
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#858d9a]">
                  <Activity size={13} className="text-[#3ecf8e]" />
                  {visibleRows.length} rows shown
                </div>
              </div>

              {/* FILTER PANEL */}
              {showFilters && (
                <div className="mb-4 rounded-lg border border-[#303641] bg-[#191c23] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold">Filters</span>
                    <button
                      onClick={addFilter}
                      className="flex items-center gap-1 text-xs text-[#3ecf8e]"
                    >
                      <Plus size={13} />
                      Add filter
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
                        className="rounded-md border border-[#303641] bg-[#111318] px-3 py-2 text-xs"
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
                        className="rounded-md border border-[#303641] bg-[#111318] px-3 py-2 text-xs"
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
                          placeholder="Value"
                          className="min-w-[120px] rounded-md border border-[#303641] bg-[#111318] px-3 py-2 text-xs outline-none"
                        />
                      )}

                      <button
                        onClick={() =>
                          setFilters((current) =>
                            current.filter((_, i) => i !== index),
                          )
                        }
                        className="p-2 text-[#858d9a] hover:text-red-400"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}

                  {filters.length === 0 && (
                    <p className="text-xs text-[#68717e]">
                      No filters added.
                    </p>
                  )}
                </div>
              )}

              {/* SELECTED ROW ACTION */}
              {selectedRows.length > 0 && (
                <div className="mb-3 flex items-center justify-between rounded-md border border-[#3ecf8e]/20 bg-[#3ecf8e]/5 p-3">
                  <span className="text-xs text-[#3ecf8e]">
                    {selectedRows.length} rows selected
                  </span>

                  <button
                    onClick={deleteRows}
                    className="flex items-center gap-2 rounded-md border border-red-500/20 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 size={13} />
                    Delete selected
                  </button>
                </div>
              )}

              {/* DATA GRID */}
              <div className="overflow-hidden rounded-lg border border-[#303641] bg-[#191c23]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max text-left text-xs">
                    <thead className="bg-[#20232b]">
                      <tr>
                        <th className="sticky left-0 z-10 w-12 border-b border-r border-[#303641] bg-[#20232b] px-3 py-3">
                          <input
                            type="checkbox"
                            checked={
                              visibleRows.length > 0 &&
                              selectedRows.length === visibleRows.length
                            }
                            onChange={toggleAllRows}
                            className="accent-[#3ecf8e]"
                          />
                        </th>

                        <th className="border-b border-[#303641] px-3 py-3 text-[10px] font-medium text-[#68717e]">
                          #
                        </th>

                        {data?.columns.map((column) => (
                          <th
                            key={column.name}
                            className="border-b border-[#303641] px-5 py-3"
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
                              <span className="font-semibold text-[#d7dbe2]">
                                {column.name}
                              </span>
                              <span className="text-[10px] font-normal text-[#68717e]">
                                {column.type || column.data_type || ""}
                              </span>

                              {sortColumn === column.name &&
                                (sortDirection === "asc" ? (
                                  <ArrowUp
                                    size={12}
                                    className="text-[#3ecf8e]"
                                  />
                                ) : (
                                  <ArrowDown
                                    size={12}
                                    className="text-[#3ecf8e]"
                                  />
                                ))}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#292d35]">
                      {loadingData && (
                        <tr>
                          <td
                            colSpan={(data?.columns.length || 0) + 2}
                            className="px-5 py-16 text-center text-xs text-[#858d9a]"
                          >
                            <RefreshCw
                              size={18}
                              className="mx-auto mb-3 animate-spin"
                            />
                            Loading rows...
                          </td>
                        </tr>
                      )}

                      {!loadingData &&
                        visibleRows.map((row, rowIndex) => (
                          <tr
                            key={`${data?.offset || 0}-${rowIndex}`}
                            className="group hover:bg-[#20252d]"
                          >
                            <td className="sticky left-0 z-[1] border-r border-[#292d35] bg-[#191c23] px-3 py-3 group-hover:bg-[#20252d]">
                              <input
                                type="checkbox"
                                checked={selectedRows.includes(rowIndex)}
                                onChange={() => toggleRow(rowIndex)}
                                className="accent-[#3ecf8e]"
                              />
                            </td>

                            <td className="px-3 py-3 text-[10px] text-[#68717e]">
                              {(data?.offset || 0) + rowIndex + 1}
                            </td>

                            {data?.columns.map((column) => (
                              <td
                                key={column.name}
                                onDoubleClick={() =>
                                  startEditing(rowIndex, column.name)
                                }
                                className="min-w-[150px] max-w-[320px] cursor-cell border-r border-[#292d35] px-5 py-3 text-[#c5cad2]"
                                title="Double click to edit"
                              >
                                {editingCell?.rowIndex === rowIndex &&
                                editingCell?.column === column.name ? (
                                  <input
                                    autoFocus
                                    value={editValue}
                                    onChange={(event) =>
                                      setEditValue(event.target.value)
                                    }
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") saveCell();
                                      if (event.key === "Escape") {
                                        setEditingCell(null);
                                      }
                                    }}
                                    className="w-full rounded border border-[#3ecf8e] bg-[#111318] px-2 py-1 text-xs outline-none"
                                  />
                                ) : (
                                  <span
                                    className={
                                      row[column.name] === null
                                        ? "italic text-[#68717e]"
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
                            className="px-5 py-16 text-center text-xs text-[#858d9a]"
                          >
                            No rows found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* PAGINATION */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#303641] px-4 py-3">
                  <div className="text-[11px] text-[#858d9a]">
                    {data
                      ? `${data.total} total rows · Page ${currentPage} of ${totalPages}`
                      : "No data"}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => changePage(-1)}
                      disabled={!data || data.offset === 0 || loadingData}
                      className="rounded-md border border-[#303641] p-2 text-[#858d9a] hover:bg-[#252932] disabled:opacity-30"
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
                      className="rounded-md border border-[#303641] p-2 text-[#858d9a] hover:bg-[#252932] disabled:opacity-30"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === "definition" && (
            <div className="overflow-hidden rounded-lg border border-[#303641] bg-[#191c23]">
              <div className="border-b border-[#303641] p-4">
                <h2 className="text-sm font-semibold">Table definition</h2>
                <p className="mt-1 text-xs text-[#858d9a]">
                  Column structure for {selectedTable?.name}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="bg-[#20232b] text-[#858d9a]">
                    <tr>
                      <th className="px-4 py-3">Column</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Nullable</th>
                      <th className="px-4 py-3">Default</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#292d35]">
                    {data?.columns.map((column) => (
                      <tr key={column.name}>
                        <td className="px-4 py-4 font-medium text-white">
                          {column.name}
                        </td>
                        <td className="px-4 py-4 text-[#c5cad2]">
                          {column.type || column.data_type || "unknown"}
                        </td>
                        <td className="px-4 py-4 text-[#858d9a]">
                          {column.nullable || column.is_nullable || "—"}
                        </td>
                        <td className="px-4 py-4 text-[#858d9a]">
                          {column.default_value ||
                            column.column_default ||
                            "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {!data?.columns.length && (
                <p className="p-8 text-center text-xs text-[#858d9a]">
                  No column information available.
                </p>
              )}
            </div>
          )}
        </div>
      </main>

      {/* INSERT MODAL */}
      {showInsert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#303641] bg-[#191c23] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#303641] p-5">
              <div>
                <h2 className="text-base font-semibold">Insert row</h2>
                <p className="mt-1 text-xs text-[#858d9a]">
                  Add a new row to {selectedTable?.name}
                </p>
              </div>

              <button
                onClick={() => setShowInsert(false)}
                className="text-[#858d9a] hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {data?.columns.map((column) => (
                <div key={column.name}>
                  <label className="mb-2 block text-xs font-medium text-[#c5cad2]">
                    {column.name}
                    <span className="ml-2 font-normal text-[#68717e]">
                      {column.type || column.data_type}
                    </span>
                  </label>

                  <input
                    value={newRow[column.name] || ""}
                    onChange={(event) =>
                      setNewRow((current) => ({
                        ...current,
                        [column.name]: event.target.value,
                      }))
                    }
                    placeholder="NULL / value"
                    className="w-full rounded-md border border-[#303641] bg-[#111318] px-3 py-2.5 text-xs outline-none focus:border-[#3ecf8e]/60"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 border-t border-[#303641] p-5">
              <button
                onClick={() => setShowInsert(false)}
                className="rounded-md border border-[#303641] px-4 py-2.5 text-xs text-[#c5cad2]"
              >
                Cancel
              </button>

              <button
                onClick={insertRow}
                disabled={busy}
                className="flex items-center gap-2 rounded-md bg-[#3ecf8e] px-4 py-2.5 text-xs font-semibold text-[#10251c]"
              >
                <Plus size={14} />
                Insert row
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
