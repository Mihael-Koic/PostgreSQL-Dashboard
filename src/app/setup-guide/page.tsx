"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cloud,
  Database,
  ExternalLink,
  LockKeyhole,
  Server,
  Terminal,
} from "lucide-react";
import type { ReactNode } from "react";
import { Alert, Badge, PageHeader, Panel, PanelHeader } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

const dockerCompose = [
  "services:",
  "  postgres:",
  "    image: postgres:17-alpine",
  "    restart: unless-stopped",
  "    environment:",
  "      POSTGRES_DB: dashboard",
  "      POSTGRES_USER: dashboard_admin",
  "      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set a value in .env}",
  "    ports:",
  '      - "127.0.0.1:5432:5432"',
  "    volumes:",
  "      - postgres_data:/var/lib/postgresql/data",
  "    healthcheck:",
  '      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]',
  "      interval: 5s",
  "      timeout: 5s",
  "      retries: 10",
  "",
  "volumes:",
  "  postgres_data:",
].join("\n");

const composeEnvironment = "POSTGRES_PASSWORD=replace-with-a-random-password";

const dashboardEnvironment = [
  "PGHOST=localhost",
  "PGPORT=5432",
  "PGUSER=dashboard_admin",
  "PGDATABASE=dashboard",
  "AUTH_SECRET=replace-with-a-different-random-secret",
].join("\n");

const secretCommand =
  'node -e "console.log(require(\'node:crypto\').randomBytes(32).toString(\'base64url\'))"';

const sqlCheck = "SELECT version(), current_database(), current_user;";

type GuideStepProps = {
  id: string;
  number: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  children: ReactNode;
};

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="code-block mt-3 overflow-x-auto">
      <code>{code}</code>
    </pre>
  );
}

function GuideStep({
  id,
  number,
  title,
  description,
  image,
  imageAlt,
  children,
}: GuideStepProps) {
  const { t } = useI18n();

  return (
    <section id={id} className="scroll-mt-24">
      <Panel className="overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
          <div className="min-w-0 p-5 sm:p-7">
            <div className="mb-3 flex items-center gap-2">
              <Badge tone="green">{t("Step {number}", { number })}</Badge>
            </div>
            <h2 className="text-lg font-semibold text-[var(--fg-strong)]">
              {title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              {description}
            </p>
            <div className="mt-5 space-y-4 text-sm leading-6 text-[var(--text-2)]">
              {children}
            </div>
          </div>
          <figure className="flex min-w-0 flex-col justify-center border-t border-[var(--border)] bg-[var(--bg)] p-3 sm:p-5 lg:border-l lg:border-t-0">
            <Image
              src={image}
              alt={t(imageAlt)}
              width={960}
              height={300}
              sizes="(max-width: 1024px) 100vw, 45vw"
              className="h-auto w-full rounded-xl border border-[var(--border)]"
            />
          </figure>
        </div>
      </Panel>
    </section>
  );
}

function ExternalGuideLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 text-[var(--accent)] underline decoration-[var(--accent)]/40 underline-offset-4 hover:decoration-[var(--accent)]"
    >
      {children}
      <ExternalLink size={13} aria-hidden="true" />
    </a>
  );
}

export default function SetupGuidePage() {
  const { locale, setLocale, t } = useI18n();

  const sections = [
    { href: "#prepare", label: t("1. Prepare") },
    { href: "#docker", label: t("2. Start PostgreSQL in Docker") },
    { href: "#local-api", label: t("3. Start the dashboard and API") },
    { href: "#connect", label: t("4. Connect and test") },
    { href: "#cloudflare-tunnel", label: t("5. Publish safely with Tunnel") },
    { href: "#cloudflare-workers", label: t("6. Workers and Hyperdrive") },
    { href: "#verify", label: t("7. Verify and troubleshoot") },
  ];

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--fg)]">
      <header className="border-b border-[var(--border)] bg-[var(--panel)]">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/login" className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]">
              <Database size={18} className="text-[var(--accent-contrast)]" />
            </span>
            <span className="truncate text-sm font-semibold text-[var(--fg-strong)]">
              PostgreSQL Manager
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === "en" ? "hr" : "en")}
              aria-label={t("Language")}
              className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text-2)] hover:bg-[var(--hover)]"
            >
              {locale === "en" ? "HR" : "EN"}
            </button>
            <Link
              href="/login"
              className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
            >
              {t("Open dashboard")}
            </Link>
          </div>
        </div>
      </header>
      <main className="page-shell max-w-[1400px]">
        <PageHeader
          title={t("Build your PostgreSQL setup")}
          description={t(
            "A beginner-friendly walkthrough from a Docker database to the dashboard API, with a safe Cloudflare option.",
          )}
          actions={
            <Badge tone="blue">
              <BookOpen size={13} aria-hidden="true" />
              {t("Beginner guide")}
            </Badge>
          }
        />

        <Alert tone="info">
          <strong>{t("Recommended path")}:</strong>{" "}
          {t(
            "Start with the recommended local setup, then choose whether to keep it private or publish the dashboard through Cloudflare.",
          )}
        </Alert>

        <Panel className="mb-6">
          <PanelHeader
            title={t("How the pieces fit together")}
            description={t(
              "The dashboard includes its own protected API. Your browser talks to the dashboard; only the Node.js server connects to PostgreSQL.",
            )}
          />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            {[
              {
                icon: ContainerIcon,
                title: t("Docker + local dashboard"),
                detail: t("Start with PostgreSQL in Docker and run this app locally."),
                href: "#docker",
              },
              {
                icon: Cloud,
                title: t("Cloudflare Tunnel"),
                detail: t("Safely publish only the web dashboard/API."),
                href: "#cloudflare-tunnel",
              },
              {
                icon: Server,
                title: t("Advanced Cloudflare Workers"),
                detail: t("A separate hosting path for a fixed database connection."),
                href: "#cloudflare-workers",
              },
            ].map(({ icon: Icon, title, detail, href }) => (
              <a
                key={title}
                href={href}
                className="group rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 transition hover:border-[var(--accent)]/50"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent)]">
                  <Icon size={18} />
                </span>
                <span className="mt-3 flex items-center gap-2 text-sm font-semibold text-[var(--fg-strong)]">
                  {title}
                  <ArrowRight
                    size={14}
                    className="opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100"
                  />
                </span>
                <span className="mt-1 block text-xs leading-5 text-[var(--muted)]">
                  {detail}
                </span>
              </a>
            ))}
          </div>
          <div className="flex items-start gap-2 border-t border-[var(--border)] px-5 py-4 text-xs leading-5 text-[var(--muted)]">
            <LockKeyhole size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <span>{t("Keep port 5432 private. Cloudflare should publish the dashboard/API, not the database port.")}</span>
          </div>
        </Panel>

        <nav
          aria-label={t("Guide contents")}
          className="mb-8 flex flex-wrap gap-2"
        >
          {sections.map((section) => (
            <a
              key={section.href}
              href={section.href}
              className="rounded-full border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--text-2)] transition hover:border-[var(--accent)]/50 hover:text-[var(--accent)]"
            >
              {section.label}
            </a>
          ))}
        </nav>

        <div className="space-y-5">
          <GuideStep
            id="prepare"
            number="01"
            title={t("Before you begin")}
            description={t("You need Docker Desktop, Node.js LTS, this project, and a password manager.")}
            image="/setup-guide/01-architecture.svg"
            imageAlt="Image: browser to protected dashboard API to private PostgreSQL database"
          >
            <ul className="list-disc space-y-2 pl-5 marker:text-[var(--accent)]">
              <li>{t("Install Docker Desktop and make sure it is running.")}</li>
              <li>{t("Install a supported Node.js LTS release and Git.")}</li>
              <li>{t("Open this repository in a terminal. Do not put real passwords in screenshots, Git, or chat.")}</li>
            </ul>
          </GuideStep>

          <GuideStep
            id="docker"
            number="02"
            title={t("Create a Docker Compose file")}
            description={t("Create compose.yaml in the project root and paste this local-development configuration. It binds PostgreSQL to this computer only and stores data in a named volume.")}
            image="/setup-guide/02-docker-postgres.svg"
            imageAlt="Image: Docker Compose starts PostgreSQL and keeps its files in a persistent volume"
          >
            <CodeBlock code={dockerCompose} />
            <p>{t("Create a .env file beside compose.yaml. Docker Compose reads this file for the password substitution. Keep it private; .env files are ignored by this project's Git configuration.")}</p>
            <p>{t("The Compose .env file and the dashboard's .env.local file are separate files with different purposes.")}</p>
            <CodeBlock code={composeEnvironment} />
            <p>{t("Generate a random password")}: <code className="font-mono text-xs">node -e &quot;console.log(require(&apos;node:crypto&apos;).randomBytes(32).toString(&apos;base64url&apos;))&quot;</code>. {t("Replace the placeholder with the generated value.")}</p>
            <h3 className="font-semibold text-[var(--fg-strong)]">{t("Start and check the database")}</h3>
            <CodeBlock
              code={[
                "docker compose up -d",
                "docker compose ps",
                "docker compose exec postgres pg_isready -U dashboard_admin -d dashboard",
              ].join("\n")}
            />
            <Alert tone="warning">
              {t("This Docker image creates its initial role with administrator privileges. That is acceptable for an isolated local exercise, but do not expose this port or reuse that role for a public application.")}
            </Alert>
          </GuideStep>

          <GuideStep
            id="local-api"
            number="03"
            title={t("Start the dashboard API locally")}
            description={t("The API is already part of this Next.js application; you do not need to install a separate PostgreSQL REST server for the dashboard.")}
            image="/setup-guide/03-node-api.svg"
            imageAlt="Image: local Node.js API securely connects the dashboard to PostgreSQL"
          >
            <h3 className="font-semibold text-[var(--fg-strong)]">{t("Install dependencies and copy the sample settings")}</h3>
            <CodeBlock
              code={[
                "npm ci",
                "cp .env.example .env.local",
                "# Windows PowerShell: Copy-Item .env.example .env.local",
              ].join("\n")}
            />
            <p>{t("Copy .env.example to .env.local, then set the defaults below. These values prefill the sign-in form; they do not automatically connect the dashboard.")}</p>
            <CodeBlock code={dashboardEnvironment} />
            <p>{t("Generate a stable session secret and keep it out of Git.")}</p>
            <CodeBlock code={secretCommand} />
            <p>{t("Use a different value from the PostgreSQL password.")}</p>
            <h3 className="font-semibold text-[var(--fg-strong)]">{t("Start the app")}</h3>
            <CodeBlock code="npm run dev -- --port 3001" />
            <p>{t("Open the local address and sign in with the same database credentials you used in the Compose file.")}</p>
          </GuideStep>

          <GuideStep
            id="connect"
            number="04"
            title={t("Connect the dashboard to PostgreSQL")}
            description={t("The dashboard makes the database connection on the server after you sign in; the browser never connects directly to port 5432.")}
            image="/setup-guide/04-dashboard-login.svg"
            imageAlt="Image: the dashboard signs in to the Docker database and verifies it with SQL"
          >
            <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-[var(--accent)]">
              <li>{t("On the sign-in page enter localhost, port 5432, database dashboard, user dashboard_admin, and the password from the private .env file.")}</li>
              <li>{t("After login, open SQL Editor and run this read-only test.")}</li>
            </ol>
            <CodeBlock code={sqlCheck} />
            <p>{t("A successful response shows the PostgreSQL version, database name, and connected role.")}</p>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4">
              <h3 className="mb-2 flex items-center gap-2 font-semibold text-[var(--fg-strong)]">
                <Database size={15} className="text-[var(--accent)]" />
                {t("Built-in API routes")}
              </h3>
              <p>{t("The /api routes use the signed-in dashboard session. Browse /api-docs for endpoints. Do not put a PostgreSQL administrator password or dashboard bearer token in a public browser application.")}</p>
              <p className="mt-2">{t("The separate application-user Auth API uses AUTH_DATABASE_URL and its own restricted role; it is not the same as the dashboard's PostgreSQL login.")}</p>
              <a href="/api-docs" className="mt-3 inline-flex items-center gap-2 font-medium text-[var(--accent)] hover:underline">
                {t("API")}
                <ArrowRight size={14} />
              </a>
            </div>
          </GuideStep>

          <GuideStep
            id="cloudflare-tunnel"
            number="05"
            title={t("Expose the dashboard with Cloudflare Tunnel")}
            description={t("This is the recommended Cloudflare option for the current project. The app and Docker database stay on your server; the outbound tunnel publishes only the dashboard over HTTPS.")}
            image="/setup-guide/05-cloudflare-tunnel.svg"
            imageAlt="Image: Cloudflare Tunnel publishes the dashboard while PostgreSQL stays private"
          >
            <ol className="list-decimal space-y-3 pl-5 marker:font-semibold marker:text-[var(--accent)]">
              <li>
                <strong className="text-[var(--fg-strong)]">{t("Run the production dashboard on the server")}.</strong>{" "}
                {t("Keep PostgreSQL bound to 127.0.0.1:5432. Run the Next.js app on localhost:3001 on the same machine as cloudflared.")}
                <CodeBlock code="npm run build && npm start -- --hostname 127.0.0.1 --port 3001" />
              </li>
              <li>
                <strong className="text-[var(--fg-strong)]">{t("Create a named tunnel and hostname")}.</strong>{" "}
                {t("In Cloudflare, create a Tunnel, install cloudflared using the command shown for your operating system, then add a Published application route to http://localhost:3001.")}
              </li>
              <li>
                <strong className="text-[var(--fg-strong)]">{t("Protect access")}.</strong>{" "}
                {t("Put the dashboard hostname behind Cloudflare Access and require an identity check. Keep dashboard login enabled as a second layer.")}
              </li>
            </ol>
            <Alert tone="warning">
              {t("Never publish port 5432 or create a public tunnel route to PostgreSQL. Cloudflare Tunnel is for the web app, not an excuse to expose the database.")}
            </Alert>
            <p>{t("Set CORS_ORIGIN only when a separate browser app calls the API from another origin. Use its exact HTTPS origin, never * in production.")}</p>
            <ExternalGuideLink href="https://developers.cloudflare.com/tunnel/get-started/">
              {t("Cloudflare Tunnel documentation")}
            </ExternalGuideLink>
          </GuideStep>

          <GuideStep
            id="cloudflare-workers"
            number="06"
            title={t("Host the API on Cloudflare Workers (advanced)")}
            description={t("Workers + Hyperdrive is a different deployment model, not a switch in the dashboard settings.")}
            image="/setup-guide/06-workers-hyperdrive.svg"
            imageAlt="Image: a Cloudflare Worker reaches a remote PostgreSQL database through Hyperdrive"
          >
            <p>{t("For a new Worker, Hyperdrive provides a PostgreSQL connection string through a Cloudflare binding. The database must be reachable from Cloudflare, or connected privately through Workers VPC.")}</p>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm leading-6 text-[var(--text-2)]">
              <p className="font-semibold text-amber-300">
                {t("This repository currently creates PostgreSQL pools from the host, user, and password entered at dashboard login. A single Hyperdrive binding targets a configured database, so it is not a drop-in replacement for this multi-connection dashboard.")}
              </p>
              <p className="mt-2">
                {t("Use the Tunnel steps above to publish this dashboard today. Choose Workers + Hyperdrive only if you are prepared to adapt and test the database connection layer, deployment adapter, bindings, and private-network access.")}
              </p>
            </div>
            <p>{t("The Cloudflare migration command changes project files. Use a clean branch or backup and review every generated change before deployment.")}</p>
            <CodeBlock code="npx @opennextjs/cloudflare migrate" />
            <p>{t("Copy the Cloudflare migration command")}: <code className="font-mono text-xs">npx wrangler login</code></p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <ExternalGuideLink href="https://opennext.js.org/cloudflare/get-started">
                {t("OpenNext Cloudflare deployment guide")}
              </ExternalGuideLink>
              <ExternalGuideLink href="https://developers.cloudflare.com/hyperdrive/">
                {t("Cloudflare Hyperdrive documentation")}
              </ExternalGuideLink>
              <ExternalGuideLink href="https://developers.cloudflare.com/workers-vpc/">
                {t("Workers VPC documentation")}
              </ExternalGuideLink>
            </div>
          </GuideStep>

          <GuideStep
            id="verify"
            number="07"
            title={t("Verify the whole connection")}
            description={t("Test from the database outward, then check the app and API after signing in.")}
            image="/setup-guide/07-verify.svg"
            imageAlt="Image: a terminal checks the database connection with SELECT version()"
          >
            <ul className="space-y-3">
              {[
                t("Docker reports the database as healthy."),
                t("Dashboard login says Connected and shows PostgreSQL version."),
                t("SELECT version() succeeds in SQL Editor."),
                t("The API documentation loads after signing in."),
                t("Backup tools are installed on the machine that runs the dashboard."),
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </GuideStep>
        </div>

        <Panel className="mt-5">
          <PanelHeader
            title={t("Common fixes")}
            description={t("Use these checks before changing firewall or database exposure.")}
          />
          <div className="grid gap-5 p-5 md:grid-cols-2">
            <TroubleshootingItem title={t("Connection refused")}>
              {t("Wait for the database health check. If the dashboard runs in Docker, use the Compose service name (for example postgres), not localhost.")}
            </TroubleshootingItem>
            <TroubleshootingItem title={t("Port already in use")}>
              <p>{t("Change the host mapping to 127.0.0.1:5433:5432 and set PGPORT=5433.")}</p>
              <CodeBlock code={'- "127.0.0.1:5433:5432"'} />
            </TroubleshootingItem>
            <TroubleshootingItem title={t("Password authentication failed")}>
              {t("Check the private .env value and the login form. Changing POSTGRES_PASSWORD does not change the password in an already initialized database volume.")}
            </TroubleshootingItem>
            <TroubleshootingItem title={t("Do not run docker compose down -v to stop the database; -v deletes its data volume.")}>
              <CodeBlock code="docker compose down" />
            </TroubleshootingItem>
          </div>
        </Panel>
      </main>
    </div>
  );
}

function TroubleshootingItem({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4">
      <h3 className="mb-2 flex items-start gap-2 text-sm font-semibold text-[var(--fg-strong)]">
        <Terminal size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" />
        {title}
      </h3>
      <div className="text-xs leading-5 text-[var(--muted)]">{children}</div>
    </div>
  );
}

function ContainerIcon() {
  return <Server size={18} aria-hidden="true" />;
}
