export type SecurityCheckId =
  | "tls"
  | "password-encryption"
  | "least-privilege"
  | "host-authentication"
  | "row-level-security"
  | "cors-origin";

export type SecurityCheck = {
  id: SecurityCheckId;
  passed: boolean;
};

type SecurityCheckInput = {
  connectionSsl: boolean;
  passwordEncryption: string | null;
  currentRole: {
    superuser: boolean;
    createRole: boolean;
    createDatabase: boolean;
    bypassRls: boolean;
  };
  hbaRules: { auth_method: string | null; error?: string | null }[];
  hbaReadable: boolean;
  tables: { rls_enabled: boolean; policies: number }[];
  corsOrigin: string;
};

function hasSpecificCorsOrigin(value: string) {
  try {
    const url = new URL(value);
    const localHttp =
      url.protocol === "http:" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);

    return (
      url.origin === value &&
      (url.protocol === "https:" || localHttp)
    );
  } catch {
    return false;
  }
}

export function evaluateSecurityChecks(input: SecurityCheckInput): SecurityCheck[] {
  const hbaSafe =
    input.hbaReadable &&
    input.hbaRules.length > 0 &&
    input.hbaRules.every(
      (rule) =>
        !rule.error && rule.auth_method !== "trust" && rule.auth_method !== "md5",
    );

  return [
    { id: "tls", passed: input.connectionSsl },
    {
      id: "password-encryption",
      passed: input.passwordEncryption === "scram-sha-256",
    },
    {
      id: "least-privilege",
      passed:
        !input.currentRole.superuser &&
        !input.currentRole.createRole &&
        !input.currentRole.createDatabase &&
        !input.currentRole.bypassRls,
    },
    { id: "host-authentication", passed: hbaSafe },
    {
      id: "row-level-security",
      passed: input.tables.every(
        (table) => table.rls_enabled && table.policies > 0,
      ),
    },
    {
      id: "cors-origin",
      passed: hasSpecificCorsOrigin(input.corsOrigin.trim()),
    },
  ];
}
