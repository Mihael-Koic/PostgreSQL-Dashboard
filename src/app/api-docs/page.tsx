"use client";

import { useMemo, useState } from "react";
import { Check, Code2, Copy, Database, FileDown, Globe, HardDrive, KeyRound, Monitor, Network, Search, ShieldCheck, Smartphone, Table2, Terminal } from "lucide-react";
import AppShell from "@/components/app-shell";
import { Badge, PageHeader, Panel, PanelHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

type Endpoint = { method: "GET" | "POST" | "PATCH" | "DELETE"; path: string; description: string; request?: string; response?: string; notes?: string };
type Platform = "ios" | "android" | "flutter" | "react" | "web";

const methodStyles: Record<Endpoint["method"], string> = {
  GET: "border-[var(--border)] bg-[var(--accent-muted)] text-[var(--accent)]",
  POST: "border-[var(--border)] bg-[var(--accent-muted)] text-[var(--accent)]",
  PATCH: "border-[var(--border)] bg-[var(--accent-muted)] text-[var(--accent)]",
  DELETE: "border-[var(--border)] bg-[var(--accent-muted)] text-[var(--accent)]",
};

const endpointGroups: { title: string; icon: typeof Network; endpoints: Endpoint[] }[] = [
  { title: "Authentication", icon: KeyRound, endpoints: [
    { method: "POST", path: "/api/auth/login", description: "Validate PostgreSQL administrator credentials and return a dashboard session token.", request: `{\n  "host": "localhost",\n  "port": 5432,\n  "database": "postgres",\n  "user": "postgres",\n  "password": "secret",\n  "ssl": "prefer"\n}`, response: `{\n  "success": true,\n  "token": "encrypted-session-token",\n  "session": { "host": "localhost", "port": 5432, "database": "postgres", "user": "postgres" },\n  "role": { "name": "postgres", "superuser": true, "canCreateDatabase": true }\n}`, notes: "This endpoint is for the dashboard's database administrator session, not end-user authentication. Do not send database administrator credentials from an end-user app." },
    { method: "GET", path: "/api/auth/session", description: "Return the current session, role, server version and database size." },
    { method: "POST", path: "/api/auth/logout", description: "Clear the HTTP-only session cookie." },
    { method: "POST", path: "/api/connection/test", description: "Open a fresh connection and run SELECT 1. Returns latency, server details and database error when it cannot connect." },
  ] },
  { title: "Application Auth API", icon: KeyRound, endpoints: [
    { method: "POST", path: "/api/identity/register", description: "Create an application user in pgm_auth and issue a 12-hour opaque bearer token.", request: `{\n  "email": "person@example.com",\n  "password": "a-long-password-at-least-12-chars",\n  "displayName": "Example Person"\n}`, response: `{\n  "success": true,\n  "user": { "id": "1", "email": "person@example.com", "displayName": "Example Person", "roles": ["user"] },\n  "token": "random-bearer-token",\n  "expiresAt": "2026-12-04T18:00:00.000Z"\n}`, notes: "Requires AUTH_DATABASE_URL, a 32+ character AUTH_SECRET, the Auth SQL schema, and AUTH_ALLOW_SIGNUPS=true. Passwords are hashed with scrypt; stored sessions contain only a token hash." },
    { method: "POST", path: "/api/identity/login", description: "Verify an application user's email and password and issue a bearer token.", request: `{\n  "email": "person@example.com",\n  "password": "a-long-password-at-least-12-chars"\n}` },
    { method: "GET", path: "/api/identity/me", description: "Return the current application user and assigned roles.", notes: "Send Authorization: Bearer <token>. Tokens expire after 12 hours." },
    { method: "POST", path: "/api/identity/logout", description: "Revoke the bearer token so it cannot be used again.", notes: "Send Authorization: Bearer <token>." },
  ] },
  { title: "Dashboard & health", icon: Network, endpoints: [
    { method: "GET", path: "/api/dashboard", description: "Server metrics, database count, connection pool usage, storage and the five largest tables.", response: `{\n  "success": true,\n  "metrics": { "databases": 3, "storageBytes": "48234496", "tables": 12, "connections": 4, "activeConnections": 1, "idleConnections": 3 },\n  "server": { "database": "postgres", "version": "16.4", "maxConnections": 100, "startedAt": "2026-12-01T08:12:00.000Z", "uptimeSeconds": 248640 },\n  "largestTables": []\n}` },
    { method: "GET", path: "/api/health", description: "Check that PostgreSQL responds. Notifications use only database failures and queries that cannot proceed." },
    { method: "GET", path: "/api/logs", description: "Application log entries, active database activity and database statistics. ?limit=200." },
    { method: "DELETE", path: "/api/logs", description: "Clear in-memory application log entries." },
  ] },
  { title: "Databases", icon: Database, endpoints: [
    { method: "GET", path: "/api/databases", description: "List every non-template database with size and connection flag.", response: `{ "success": true, "databases": [{ "name": "postgres", "size_bytes": "8123456", "size": "7933 kB", "allow_connections": true }] }` },
    { method: "POST", path: "/api/databases", description: "Create a database.", request: `{ "name": "my_new_database" }`, notes: "Names must match /^[a-zA-Z_][a-zA-Z0-9_-]{0,62}$/ and be unique." },
    { method: "DELETE", path: "/api/databases", description: "Drop a database with FORCE.", request: `{ "name": "my_new_database" }`, notes: "postgres, template0 and template1 are protected. This permanently deletes data." },
  ] },
  { title: "Tables & rows", icon: Table2, endpoints: [
    { method: "GET", path: "/api/tables?database=postgres", description: "List tables and schemas in the current or selected database.", response: `{ "success": true, "database": "postgres", "tables": [{ "schema": "public", "name": "users", "type": "BASE TABLE" }], "schemas": ["public"] }` },
    { method: "POST", path: "/api/tables", description: "Create a table with a validated column builder.", request: `{\n  "database": "postgres",\n  "schema": "public",\n  "name": "orders",\n  "columns": [\n    { "name": "id", "type": "bigserial", "primaryKey": true },\n    { "name": "customer", "type": "text", "nullable": false },\n    { "name": "total", "type": "numeric(10,2)", "defaultValue": "0" }\n  ]\n}`, notes: "Identifiers are quoted. Types and default expressions are validated." },
    { method: "DELETE", path: "/api/tables?database=postgres&schema=public&table=orders", description: "Drop a table permanently." },
    { method: "GET", path: "/api/table-data?database=postgres&schema=public&table=users&limit=50&offset=0", description: "Return column metadata, primary key columns, paginated rows and total row count.", response: `{ "success": true, "columns": [], "primaryKey": ["id"], "editable": true, "rows": [], "total": 1, "limit": 50, "offset": 0 }` },
    { method: "POST", path: "/api/table-rows", description: "Insert, update or delete rows. Updates and deletes require a primary key.", request: `{\n  "database": "postgres",\n  "schema": "public",\n  "table": "users",\n  "action": "update",\n  "values": { "email": "new@example.com" },\n  "keys": { "id": 1 }\n}`, notes: "action is insert, update or delete. Values are parameterized; identifiers are quoted." },
    { method: "GET", path: "/api/table-admin/rls?database=postgres&schema=public&table=users", description: "Return table RLS/Force RLS state, policies and available database roles." },
    { method: "POST", path: "/api/table-admin/rls", description: "Enable/disable RLS or Force RLS, or create, edit and delete policies.", request: `{\n  "database": "postgres",\n  "schema": "public",\n  "table": "users",\n  "action": "set-rls",\n  "enabled": true,\n  "force": false,\n  "confirmed": true\n}`, notes: "Policy actions are save-policy and delete-policy. Policy expressions are PostgreSQL boolean expressions; review them before saving." },
    { method: "GET", path: "/api/table-admin/structure?database=postgres&schema=public&table=users", description: "Return columns, indexes and primary key, unique, check and foreign-key constraints." },
    { method: "POST", path: "/api/table-admin/structure", description: "Add, update or remove columns; create/drop indexes; create/drop constraints.", request: `{\n  "database": "postgres",\n  "schema": "public",\n  "table": "users",\n  "action": "create-index",\n  "name": "users_email_idx",\n  "columns": ["email"],\n  "method": "btree",\n  "unique": true\n}`, notes: "Other actions include add-column, update-column, drop-column, drop-index, create-constraint and drop-constraint. Column/index/constraint removals require confirmed: true and never use CASCADE." },
  ] },
  { title: "SQL", icon: Terminal, endpoints: [{ method: "POST", path: "/api/sql", description: "Execute one or more PostgreSQL statements, including DDL and DML, against a selected database with a 15s statement timeout.", request: `{ "database": "postgres", "sql": "CREATE TABLE public.users (id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, email text NOT NULL);" }`, response: `{ "success": true, "database": "postgres", "results": [{ "command": "CREATE", "rowCount": null, "columns": [], "rows": [], "truncated": false }], "executionTime": 12 }`, notes: "Accepts any SQL allowed by the connected PostgreSQL role. SQL is limited to 100,000 characters; query results are capped at 500 rows per statement." }] },
  { title: "Users & roles", icon: KeyRound, endpoints: [
    { method: "GET", path: "/api/roles", description: "List roles, attributes, connection limits and memberships." },
    { method: "POST", path: "/api/roles", description: "Create a role.", request: `{ "name": "app_user", "password": "strong-password", "canLogin": true, "createDb": false, "createRole": false, "superuser": false, "connectionLimit": -1 }` },
    { method: "PATCH", path: "/api/roles", description: "Change password, login flag or connection limit.", request: `{ "name": "app_user", "password": "new-password" }` },
    { method: "DELETE", path: "/api/roles", description: "Drop a role. Owned objects must be reassigned first.", request: `{ "name": "app_user" }`, notes: "pg_* roles and the role used by the dashboard are protected." },
  ] },
  { title: "Security", icon: ShieldCheck, endpoints: [{ method: "GET", path: "/api/security", description: "SSL/TLS status, password encryption, role counts, row-level security, pg_hba rules (superuser only) and installed extensions." }] },
  { title: "Backups", icon: HardDrive, endpoints: [
    { method: "GET", path: "/api/backups", description: "List SQL backups and report whether pg_dump and psql are available." },
    { method: "POST", path: "/api/backups", description: "Create a backup, delete a backup, or restore into a brand-new database.", request: `{ "action": "create", "database": "postgres" }\n{ "action": "restore", "file": "postgres-20261204-120000.sql", "targetDatabase": "postgres_restore" }\n{ "action": "delete", "file": "postgres-20261204-120000.sql" }`, notes: "Restore never overwrites an existing database; it drops the new target again if psql fails." },
    { method: "GET", path: "/api/backups/:file", description: "Download a backup as an SQL attachment." },
  ] },
  { title: "Settings", icon: FileDown, endpoints: [
    { method: "GET", path: "/api/settings", description: "Sanitized connection configuration, server runtime settings, app runtime information and pool statistics. Password is never returned." },
    { method: "GET", path: "/api/settings/env", description: "Read .env.local or .env with sensitive values masked. ?reveal=1 reveals values to an authenticated administrator." },
  ] },
];

const platforms: { id: Platform; name: string; icon: typeof Code2; hint: string }[] = [
  { id: "ios", name: "iOS", icon: Smartphone, hint: "Swift + URLSession. Keep the token in Keychain." },
  { id: "android", name: "Android", icon: Smartphone, hint: "Kotlin + OkHttp. Keep the token in encrypted storage." },
  { id: "flutter", name: "Flutter", icon: Smartphone, hint: "Dart + http. Keep the token in platform-secure storage." },
  { id: "react", name: "React", icon: Code2, hint: "React component. Configure CORS_ORIGIN." },
  { id: "web", name: "Web", icon: Monitor, hint: "Plain HTML + JavaScript. No extra package." },
];

const samples: Record<Platform, { title: string; language: string; code: string }> = {
  ios: { title: "iOS / Swift", language: "Swift", code: `import Foundation

let api = URL(string: "https://your-server.example.com")!

struct LoginBody: Encodable {
    let host: String
    let port: Int
    let database: String
    let user: String
    let password: String
    let ssl: String
}

struct LoginResponse: Decodable { let token: String }
struct Table: Decodable { let schema: String; let name: String; let type: String }

func login(host: String, database: String, user: String, password: String) async throws -> String {
    var request = URLRequest(url: api.appendingPathComponent("api/auth/login"))
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try JSONEncoder().encode(LoginBody(
        host: host, port: 5432, database: database, user: user,
        password: password, ssl: "require"
    ))

    let (data, response) = try await URLSession.shared.data(for: request)
    guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
        throw URLError(.badServerResponse)
    }
    return try JSONDecoder().decode(LoginResponse.self, from: data).token
}

func tables(token: String, database: String) async throws -> [Table] {
    var components = URLComponents(url: api.appendingPathComponent("api/tables"), resolvingAgainstBaseURL: false)!
    components.queryItems = [URLQueryItem(name: "database", value: database)]
    var request = URLRequest(url: components.url!)
    request.setValue("Bearer \\(token)", forHTTPHeaderField: "Authorization")

    let (data, response) = try await URLSession.shared.data(for: request)
    guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
        throw URLError(.badServerResponse)
    }
    struct TablesResponse: Decodable { let tables: [Table] }
    return try JSONDecoder().decode(TablesResponse.self, from: data).tables
}

// let token = try await login(host: "db.example.com", database: "postgres", user: "app_user", password: password)
// let tables = try await tables(token: token, database: "postgres")` },
  android: { title: "Android / Kotlin", language: "Kotlin", code: `import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException

class DashboardApi(private val baseUrl: String) {
    private val client = OkHttpClient()
    private val json = "application/json".toMediaType()
    private val root = baseUrl.trimEnd('/')

    suspend fun login(host: String, database: String, user: String, password: String): String =
        withContext(Dispatchers.IO) {
            val body = JSONObject()
                .put("host", host).put("port", 5432).put("database", database)
                .put("user", user).put("password", password).put("ssl", "require")
                .toString().toRequestBody(json)
            val request = Request.Builder().url("$root/api/auth/login").post(body).build()
            client.newCall(request).execute().use { response ->
                val text = response.body?.string().orEmpty()
                if (!response.isSuccessful) throw IOException(text.ifBlank { response.message })
                JSONObject(text).getString("token")
            }
        }

    suspend fun tables(token: String, database: String): List<JSONObject> =
        withContext(Dispatchers.IO) {
            val request = Request.Builder()
                .url("$root/api/tables?database=$database")
                .header("Authorization", "Bearer $token")
                .build()
            client.newCall(request).execute().use { response ->
                val text = response.body?.string().orEmpty()
                if (!response.isSuccessful) throw IOException(text.ifBlank { response.message })
                val array = JSONObject(text).getJSONArray("tables")
                (0 until array.length()).map { array.getJSONObject(it) }
            }
        }
}

// val api = DashboardApi("https://your-server.example.com")
// val token = api.login("db.example.com", "postgres", "app_user", password)
// val tables = api.tables(token, "postgres")

// Gradle: implementation("com.squareup.okhttp3:okhttp:4.12.0")
// Gradle: implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")` },
  flutter: { title: "Flutter / Dart", language: "Dart", code: `import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

const api = 'https://your-server.example.com';
const secureStorage = FlutterSecureStorage();

Future<String> login({
  required String host,
  required String database,
  required String user,
  required String password,
}) async {
  final response = await http.post(
    Uri.parse('$api/api/auth/login'),
    headers: {'Content-Type': 'application/json'},
    body: jsonEncode({
      'host': host,
      'port': 5432,
      'database': database,
      'user': user,
      'password': password,
      'ssl': 'require',
    }),
  );
  final result = jsonDecode(response.body) as Map<String, dynamic>;
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw Exception(result['error'] ?? 'Login failed');
  }
  final token = result['token'] as String;
  await secureStorage.write(key: 'pgm_session', value: token);
  return token;
}

Future<List<dynamic>> loadTables(String token, String database) async {
  final uri = Uri.parse('$api/api/tables').replace(
    queryParameters: {'database': database},
  );
  final response = await http.get(
    uri,
    headers: {'Authorization': 'Bearer $token'},
  );
  final result = jsonDecode(response.body) as Map<String, dynamic>;
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw Exception(result['error'] ?? 'Could not load tables');
  }
  return result['tables'] as List<dynamic>;
}

// pubspec.yaml:
// http: ^1.2.0
// flutter_secure_storage: ^9.2.0
// Only connect using a dedicated, least-privileged PostgreSQL role over HTTPS.` },
  react: { title: "React", language: "TSX", code: `import { useCallback, useEffect, useState } from "react";

const API = "https://your-server.example.com";
type Table = { schema: string; name: string; type: string };

export function DashboardTables() {
    const [host, setHost] = useState("db.example.com");
    const [database, setDatabase] = useState("postgres");
    const [user, setUser] = useState("app_user");
    const [password, setPassword] = useState("");
    const [token, setToken] = useState("");
    const [tables, setTables] = useState<Table[]>([]);
    const [error, setError] = useState("");

    const loadTables = useCallback(async (activeToken: string, db: string) => {
        const response = await fetch(API + "/api/tables?database=" + encodeURIComponent(db), {
            headers: { Authorization: "Bearer " + activeToken },
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || "Could not load tables");
        setTables(result.tables);
    }, []);

    useEffect(() => {
        if (!token) return;
        loadTables(token, database).catch((err) => setError(err.message));
    }, [token, database, loadTables]);

    async function connect(event: React.FormEvent) {
        event.preventDefault();
        setError("");
        try {
            const response = await fetch(API + "/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ host, port: 5432, database, user, password, ssl: "require" }),
            });
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.error || "Login failed");
            setToken(result.token);
        } catch (err) { setError(err instanceof Error ? err.message : "Login failed"); }
    }

    return <section>
        <form onSubmit={connect}>
            <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="Host" />
            <input value={database} onChange={(e) => setDatabase(e.target.value)} placeholder="Database" />
            <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="User" />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
            <button type="submit">Connect</button>
        </form>
        {error && <p role="alert">{error}</p>}
        <ul>{tables.map((table) => <li key={table.schema + "." + table.name}>{table.schema}.{table.name}</li>)}</ul>
    </section>;
}

// Set CORS_ORIGIN on the dashboard server to your React app origin.
// Keep administrator credentials/tokens out of public production bundles when possible.` },
  web: { title: "Web / plain JavaScript", language: "HTML", code: `<!doctype html>
<html>
<body>
  <form id="login">
    <input name="host" value="db.example.com" required>
    <input name="database" value="postgres" required>
    <input name="user" value="app_user" required>
    <input name="password" type="password" required>
    <button>Connect</button>
  </form>
  <ul id="tables"></ul>
  <p id="status"></p>

<script type="module">
  const API = "https://your-server.example.com";
  const form = document.getElementById("login");
  const list = document.getElementById("tables");
  const status = document.getElementById("status");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    try {
      const login = await fetch(API + "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host: data.get("host"), port: 5432, database: data.get("database"),
          user: data.get("user"), password: data.get("password"), ssl: "require"
        })
      });
      const session = await login.json();
      if (!login.ok || !session.success) throw new Error(session.error || "Login failed");

      const response = await fetch(API + "/api/tables?database=" + encodeURIComponent(data.get("database")), {
        headers: { Authorization: "Bearer " + session.token }
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Could not load tables");
      list.replaceChildren(...result.tables.map((table) => {
        const item = document.createElement("li");
        item.textContent = table.schema + "." + table.name;
        return item;
      }));
      status.textContent = "Connected";
    } catch (error) {
      status.textContent = error.message;
    }
  });
</script>
</body>
</html>

<!-- Set CORS_ORIGIN on the dashboard server to this page's origin. -->` },
};

export default function ApiDocsPage() {
  const { t } = useI18n();
  const [activePlatform, setActivePlatform] = useState<Platform>("ios");
  const [copied, setCopied] = useState("");
  const [endpointSearch, setEndpointSearch] = useState("");
  const baseUrl = typeof window === "undefined" ? "http://localhost:3001" : window.location.origin;
  const activeSample = samples[activePlatform];
  const activeHint = platforms.find((platform) => platform.id === activePlatform)?.hint ?? "";
  const visibleEndpointGroups = useMemo(() => {
    const query = endpointSearch.trim().toLocaleLowerCase();
    if (!query) return endpointGroups;

    return endpointGroups
      .map((group) => ({
        ...group,
        endpoints: group.endpoints.filter((endpoint) =>
          [group.title, endpoint.method, endpoint.path, t(endpoint.description), endpoint.notes ? t(endpoint.notes) : ""]
            .join(" ")
            .toLocaleLowerCase()
            .includes(query),
        ),
      }))
      .filter((group) => group.endpoints.length > 0);
  }, [endpointSearch, t]);

  async function copy(id: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(id);
      window.setTimeout(() => setCopied(""), 1500);
    } catch { /* clipboard may be unavailable */ }
  }

  return (
    <AppShell>
      <div className="page-shell max-w-[1400px]">
        <PageHeader title="API" description={t("Every dashboard feature is backed by a Next.js route handler that talks directly to PostgreSQL.")} actions={<Badge tone="green">{t("Node runtime")}</Badge>} />

        <Panel className="mb-5">
          <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-3">
            <div><div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{t("Base URL")}</div><div className="mt-1 break-all font-mono text-xs text-[var(--text-2)]">{baseUrl}</div></div>
            <div><div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{t("Format")}</div><div className="mt-1 text-xs text-[var(--text-2)]">{t("JSON request and response bodies")}</div></div>
            <div><div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{t("Authentication")}</div><div className="mt-1 text-xs text-[var(--text-2)]">{t("Bearer token or session cookie")}</div></div>
          </div>
        </Panel>

        <div className="mb-5 rounded-2xl border border-[var(--border)] bg-[var(--accent-muted)] p-4 text-xs leading-relaxed text-[var(--fg-strong)]">{t("Keep this dashboard private.")} {t("It exposes privileged operations such as DROP DATABASE, ALTER ROLE and arbitrary SQL. Log in first, keep the token secret, and terminate TLS in a reverse proxy before exposing the API to the internet.")}</div>

        <section className="mb-8">
          <div className="mb-4"><h2 className="text-lg font-semibold text-[var(--fg-strong)]">{t("Connect your applications")}</h2><p className="mt-1 text-xs text-[var(--muted)]">{t("Working samples for iOS, Android, React and plain web.")} {t(activeHint)}</p></div>
          <div role="tablist" aria-label={t("Choose your app platform")} className="mb-4 flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">{platforms.map((platform) => { const Icon = platform.icon; return <button key={platform.id} type="button" role="tab" aria-selected={activePlatform === platform.id} onClick={() => setActivePlatform(platform.id)} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${activePlatform === platform.id ? "bg-[var(--accent-muted)] text-[var(--accent)]" : "text-[var(--muted)] hover:bg-[var(--hover)]"}`}><Icon size={14} />{platform.name}</button>; })}</div>
          <Panel>
            <PanelHeader title={activeSample.title} description={activeSample.language} actions={<button onClick={() => copy(activePlatform, activeSample.code)} className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-[11px] text-[var(--text-2)] hover:bg-[var(--hover)]">{copied === activePlatform ? <Check size={12} /> : <Copy size={12} />}{t("Copy code")}</button>} />
            <pre className="code-block max-h-[560px] rounded-none border-0">{activeSample.code}</pre>
          </Panel>
        </section>

        <div className="mb-5 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-4 text-[11px] leading-relaxed text-[var(--muted)]"><strong className="text-[var(--text-2)]">CORS:</strong> {t("Native iOS/Android apps do not need CORS; browser apps should set")} <code>CORS_ORIGIN</code> {t("to their origin. Browser-held administrator tokens are powerful—use a restricted read-only role or a server-side proxy for production.")} <strong className="text-[var(--text-2)]">{t("Token lifetime.")}</strong> {t("Tokens expire after 12 hours.")}</div>

        <section className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[var(--fg-strong)]">{t("API endpoints")}</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">{t("Browse endpoints by feature or search by method, route and description.")}</p>
            </div>
            <label className="relative block w-full sm:max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input
                value={endpointSearch}
                onChange={(event) => setEndpointSearch(event.target.value)}
                placeholder={t("Search endpoints")}
                aria-label={t("Search endpoints")}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--panel)] py-2.5 pl-9 pr-3 text-xs text-[var(--fg-strong)] outline-none focus:border-[var(--accent)]"
              />
            </label>
          </div>
          {visibleEndpointGroups.map((group) => { const Icon = group.icon; return (
            <Panel key={group.title}>
              <PanelHeader title={t(group.title)} description={t("{count} {endpoints}", { count: group.endpoints.length, endpoints: group.endpoints.length === 1 ? t("endpoint") : t("endpoints") })} actions={<Icon size={17} className="text-[var(--muted)]" />} />
              <div className="divide-y divide-[var(--border)]">
                {group.endpoints.map((endpoint) => <div key={`${endpoint.method}-${endpoint.path}`} className="p-5"><div className="flex flex-wrap items-center gap-3"><span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${methodStyles[endpoint.method]}`}>{endpoint.method}</span><code className="break-all font-mono text-xs text-[var(--fg)]">{endpoint.path}</code></div><p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">{t(endpoint.description)}</p>{endpoint.notes && <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">{t(endpoint.notes)}</p>}{endpoint.request && <div className="mt-3"><div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{t("Request")}</div><pre className="code-block">{endpoint.request}</pre></div>}{endpoint.response && <div className="mt-3"><div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{t("Response")}</div><pre className="code-block">{endpoint.response}</pre></div>}</div>)}
              </div>
            </Panel>
          ); })}
          {visibleEndpointGroups.length === 0 && (
            <Panel>
              <div className="p-8 text-center text-xs text-[var(--muted)]">{t("No API endpoints match this search.")}</div>
            </Panel>
          )}
        </section>
      </div>
    </AppShell>
  );
}
