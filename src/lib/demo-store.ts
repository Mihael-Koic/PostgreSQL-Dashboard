import "server-only";

export type DemoColumn = {
  name: string;
  type: string;
  nullable: boolean;
  default_value: string | null;
  position: number;
  identity: string;
  generated: string;
};

export type DemoPolicy = {
  name: string;
  permissive: "PERMISSIVE" | "RESTRICTIVE";
  roles: string[];
  command: "ALL" | "SELECT" | "INSERT" | "UPDATE" | "DELETE";
  using_expression: string | null;
  with_check_expression: string | null;
};

export type DemoTable = {
  schema: string;
  name: string;
  type: string;
  columns: DemoColumn[];
  primaryKey: string[];
  rows: Record<string, unknown>[];
  rlsEnabled: boolean;
  forceRls: boolean;
  policies: DemoPolicy[];
  indexes: {
    name: string;
    definition: string;
    unique: boolean;
    constraint_backed: boolean;
  }[];
  constraints: { name: string; kind: string; definition: string }[];
};

export type DemoRole = {
  name: string;
  superuser: boolean;
  inherit: boolean;
  create_role: boolean;
  create_db: boolean;
  can_login: boolean;
  replication: boolean;
  bypass_rls: boolean;
  connection_limit: number;
  valid_until: string | null;
  member_of: string[];
};

export type DemoIdentityUser = {
  id: string;
  email: string;
  displayName: string;
  disabledAt: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  activeSessions: number;
  roles: string[];
};

export type DemoState = {
  databases: {
    name: string;
    size_bytes: string;
    size: string;
    allow_connections: boolean;
  }[];
  tables: DemoTable[];
  roles: DemoRole[];
  backups: {
    name: string;
    size: number;
    createdAt: string;
    modifiedAt: string;
  }[];
  logs: {
    id: string;
    level: string;
    source: string;
    message: string;
    createdAt: string;
  }[];
  identityUsers: DemoIdentityUser[];
};

const globalForDemo = globalThis as typeof globalThis & {
  __pgManagerDemoStates?: Map<string, DemoState>;
};

const demoStates: Map<string, DemoState> =
  globalForDemo.__pgManagerDemoStates ?? new Map<string, DemoState>();
globalForDemo.__pgManagerDemoStates = demoStates;
const MAX_DEMO_SESSIONS = 100;

function column(
  name: string,
  type: string,
  position: number,
  nullable = true,
  defaultValue: string | null = null,
): DemoColumn {
  return {
    name,
    type,
    nullable,
    default_value: defaultValue,
    position,
    identity: "",
    generated: "",
  };
}

function createInitialIdentityUsers(): DemoIdentityUser[] {
  return [
    {
      id: "1001",
      email: "alex.morgan@example.test",
      displayName: "Alex Morgan",
      disabledAt: null,
      createdAt: "2025-02-22T10:00:00.000Z",
      lastSignInAt: "2025-02-22T12:15:00.000Z",
      activeSessions: 2,
      roles: ["user"],
    },
    {
      id: "1002",
      email: "sam.lee@example.test",
      displayName: "Sam Lee",
      disabledAt: null,
      createdAt: "2025-02-21T08:30:00.000Z",
      lastSignInAt: "2025-02-22T09:45:00.000Z",
      activeSessions: 1,
      roles: ["user"],
    },
    {
      id: "1003",
      email: "jordan.taylor@example.test",
      displayName: "Jordan Taylor",
      disabledAt: "2025-02-22T08:00:00.000Z",
      createdAt: "2025-02-18T14:20:00.000Z",
      lastSignInAt: "2025-02-20T11:10:00.000Z",
      activeSessions: 0,
      roles: ["user"],
    },
  ];
}

function createInitialState(): DemoState {
  const products: DemoTable = {
    schema: "public",
    name: "products",
    type: "BASE TABLE",
    columns: [
      column("id", "integer", 1, false, "nextval('products_id_seq'::regclass)"),
      column("name", "text", 2, false),
      column("category", "text", 3),
      column("price", "numeric", 4, false),
      column("stock", "integer", 5, false, "0"),
      column("created_at", "timestamp with time zone", 6, false, "now()"),
    ],
    primaryKey: ["id"],
    rows: [
      { id: 1, name: "Wireless Headphones", category: "Electronics", price: 89.99, stock: 42, created_at: "2025-01-12T10:30:00.000Z" },
      { id: 2, name: "Desk Lamp", category: "Home", price: 34.5, stock: 18, created_at: "2025-02-04T14:15:00.000Z" },
      { id: 3, name: "Travel Mug", category: "Accessories", price: 19.95, stock: 73, created_at: "2025-02-18T08:45:00.000Z" },
    ],
    rlsEnabled: false,
    forceRls: false,
    policies: [],
    indexes: [
      { name: "products_pkey", definition: "CREATE UNIQUE INDEX products_pkey ON public.products USING btree (id)", unique: true, constraint_backed: true },
      { name: "products_category_idx", definition: "CREATE INDEX products_category_idx ON public.products USING btree (category)", unique: false, constraint_backed: false },
    ],
    constraints: [
      { name: "products_pkey", kind: "primary", definition: "PRIMARY KEY (id)" },
    ],
  };

  const customers: DemoTable = {
    schema: "public",
    name: "customers",
    type: "BASE TABLE",
    columns: [
      column("id", "integer", 1, false, "nextval('customers_id_seq'::regclass)"),
      column("full_name", "text", 2, false),
      column("email", "text", 3, false),
      column("status", "text", 4, false, "'active'::text"),
      column("created_at", "timestamp with time zone", 5, false, "now()"),
    ],
    primaryKey: ["id"],
    rows: [
      { id: 1, full_name: "Alex Morgan", email: "alex@example.test", status: "active", created_at: "2025-01-06T09:00:00.000Z" },
      { id: 2, full_name: "Sam Rivera", email: "sam@example.test", status: "active", created_at: "2025-01-21T11:20:00.000Z" },
      { id: 3, full_name: "Jordan Lee", email: "jordan@example.test", status: "inactive", created_at: "2025-02-10T16:40:00.000Z" },
    ],
    rlsEnabled: true,
    forceRls: false,
    policies: [
      { name: "customers_read_demo", permissive: "PERMISSIVE", roles: ["PUBLIC"], command: "SELECT", using_expression: "true", with_check_expression: null },
    ],
    indexes: [
      { name: "customers_pkey", definition: "CREATE UNIQUE INDEX customers_pkey ON public.customers USING btree (id)", unique: true, constraint_backed: true },
      { name: "customers_email_key", definition: "CREATE UNIQUE INDEX customers_email_key ON public.customers USING btree (email)", unique: true, constraint_backed: true },
    ],
    constraints: [
      { name: "customers_pkey", kind: "primary", definition: "PRIMARY KEY (id)" },
      { name: "customers_email_key", kind: "unique", definition: "UNIQUE (email)" },
    ],
  };

  const orders: DemoTable = {
    schema: "public",
    name: "orders",
    type: "BASE TABLE",
    columns: [
      column("id", "integer", 1, false, "nextval('orders_id_seq'::regclass)"),
      column("customer_id", "integer", 2, false),
      column("status", "text", 3, false, "'pending'::text"),
      column("total", "numeric", 4, false),
      column("ordered_at", "timestamp with time zone", 5, false, "now()"),
    ],
    primaryKey: ["id"],
    rows: [
      { id: 1001, customer_id: 1, status: "shipped", total: 124.49, ordered_at: "2025-02-20T13:15:00.000Z" },
      { id: 1002, customer_id: 2, status: "pending", total: 54.95, ordered_at: "2025-02-22T10:05:00.000Z" },
    ],
    rlsEnabled: false,
    forceRls: false,
    policies: [],
    indexes: [
      { name: "orders_pkey", definition: "CREATE UNIQUE INDEX orders_pkey ON public.orders USING btree (id)", unique: true, constraint_backed: true },
    ],
    constraints: [
      { name: "orders_pkey", kind: "primary", definition: "PRIMARY KEY (id)" },
    ],
  };

  return {
    databases: [
      { name: "postgres", size_bytes: "44040192", size: "42 MB", allow_connections: true },
      { name: "demo_analytics", size_bytes: "18874368", size: "18 MB", allow_connections: true },
    ],
    tables: [products, customers, orders],
    roles: [
      { name: "demo_user", superuser: false, inherit: true, create_role: false, create_db: true, can_login: true, replication: false, bypass_rls: false, connection_limit: -1, valid_until: null, member_of: ["pg_read_all_data"] },
      { name: "app_readonly", superuser: false, inherit: true, create_role: false, create_db: false, can_login: true, replication: false, bypass_rls: false, connection_limit: 20, valid_until: null, member_of: [] },
      { name: "reporting", superuser: false, inherit: true, create_role: false, create_db: false, can_login: false, replication: false, bypass_rls: false, connection_limit: -1, valid_until: null, member_of: [] },
    ],
    backups: [
      { name: "postgres_2025-02-20_120000.sql", size: 28672, createdAt: "2025-02-20T12:00:00.000Z", modifiedAt: "2025-02-20T12:00:00.000Z" },
    ],
    logs: [
      { id: "log-1", level: "info", source: "connection", message: "Demo PostgreSQL connection established.", createdAt: "2025-02-22T10:00:00.000Z" },
      { id: "log-2", level: "info", source: "backup", message: "Sample backup is available for download.", createdAt: "2025-02-21T16:30:00.000Z" },
      { id: "log-3", level: "warning", source: "security", message: "Review row-level security policies before enabling them.", createdAt: "2025-02-21T09:15:00.000Z" },
    ],
    identityUsers: createInitialIdentityUsers(),
  };
}

export function getDemoState(id: string) {
  let state = demoStates.get(id);
  if (!state) {
    if (demoStates.size >= MAX_DEMO_SESSIONS) {
      const oldest = demoStates.keys().next().value;
      if (oldest) demoStates.delete(oldest);
    }
    state = createInitialState();
    demoStates.set(id, state);
  }
  if (!Array.isArray(state.identityUsers)) {
    state.identityUsers = createInitialIdentityUsers();
  }
  return state;
}

export function clearDemoState(id: string) {
  demoStates.delete(id);
}
