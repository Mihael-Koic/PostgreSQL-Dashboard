"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Locale = "en" | "hr";

type LanguageContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LOCALE_STORAGE_KEY = "pgm_locale";

const hr: Record<string, string> = {
  // Shell / navigation
  OVERVIEW: "PREGLED",
  DEVELOPMENT: "RAZVOJ",
  TOOLS: "ALATI",
  Dashboard: "Nadzorna ploča",
  Databases: "Baze podataka",
  "Table Editor": "Uređivač tablica",
  "SQL Editor": "SQL uređivač",
  API: "API",
  "Users & Roles": "Korisnici i uloge",
  Security: "Sigurnost",
  Backups: "Sigurnosne kopije",
  Settings: "Postavke",
  Logs: "Zapisnici",
  "Help & Support": "Pomoć i podrška",
  Administrator: "Administrator",
  "Database user": "Korisnik baze",
  "Log out": "Odjava",
  "Open navigation": "Otvori navigaciju",
  "Close navigation": "Zatvori navigaciju",
  "Close sidebar": "Zatvori bočnu traku",
  "Toggle theme": "Promijeni temu",
  "Dark mode": "Tamni način",
  "Light mode": "Svijetli način",
  Language: "Jezik",
  English: "Engleski",
  Croatian: "Hrvatski",
  Connected: "Povezano",
  "Not connected": "Nije povezano",
  Notifications: "Obavijesti",
  "No database issues": "Nema problema s bazom",
  "All database checks are passing.": "Sve provjere baze podataka prolaze.",
  "Database issues": "Problemi s bazom podataka",
  "View logs": "Prikaži zapisnike",
  "Refresh": "Osvježi",
  "Refreshing...": "Osvježavanje...",
  "Loading...": "Učitavanje...",
  "Try again": "Pokušaj ponovno",
  "Cancel": "Odustani",
  "Close": "Zatvori",
  "Save": "Spremi",
  "Search": "Pretraži",
  "Copy": "Kopiraj",
  "Copied!": "Kopirano!",
  "Clear": "Očisti",
  "Delete": "Obriši",
  "Create": "Stvori",
  "Details": "Detalji",
  "Status": "Status",
  "Name": "Naziv",
  "Type": "Tip",
  "Size": "Veličina",
  "Table": "Tablica",
  "Schema": "Shema",
  "Rows": "Redci",
  "Actions": "Radnje",
  "Enabled": "Uključeno",
  "Disabled": "Isključeno",
  "Yes": "Da",
  "No": "Ne",
  "Unknown": "Nepoznato",
  "Warning": "Upozorenje",
  "Error": "Greška",
  "Info": "Informacija",
  "Success": "Uspjeh",
  "Overview": "Pregled",
  "General": "Općenito",
  "Appearance": "Izgled",
  "Accent color": "Boja naglaska",
  "Choose an accent color for buttons and highlights.":
    "Odaberite boju naglaska za gumbe i istaknute elemente.",
  "Select accent color": "Odaberi boju naglaska",
  Orange: "Narančasta",
  Green: "Zelena",
  Blue: "Plava",
  Purple: "Ljubičasta",
  Rose: "Ružičasta",
  "White background with selected accent": "Bijela pozadina s odabranom bojom",
  "Dark background with selected accent": "Tamna pozadina s odabranom bojom",
  "Connection": "Veza",
  "Server": "Poslužitelj",
  "Environment": "Okruženje",
  "Application": "Aplikacija",
  "Preferences": "Postavke",
  "Account": "Račun",
  "Database": "Baza podataka",
  "Storage": "Pohrana",
  "Connections": "Veze",
  "Tables": "Tablice",
  "Uptime": "Vrijeme rada",
  "Version": "Verzija",
  "Host": "Host",
  "Port": "Port",
  "User": "Korisnik",
  "Password": "Lozinka",
  "SSL mode": "SSL način",
  "Test connection": "Testiraj vezu",
  "Testing...": "Testiranje...",
  "Connection test": "Test veze",
  "Connection successful": "Veza je uspješna",
  "Connection failed": "Veza nije uspjela",
  "Could not test the connection.": "Nije moguće testirati vezu.",
  "Copy .env template": "Kopiraj .env predložak",
  "Environment file": "Datoteka okruženja",
  "Show values": "Prikaži vrijednosti",
  "Hide values": "Sakrij vrijednosti",
  "Reload environment file": "Ponovno učitaj datoteku okruženja",
  "Sensitive values are hidden until you choose Show values.":
    "Osjetljive vrijednosti skrivene su dok ne odaberete Prikaži vrijednosti.",
  "Changes to the environment file require a server restart.":
    "Promjene datoteke okruženja zahtijevaju ponovno pokretanje poslužitelja.",
  "No .env.local or .env file was found in the server working directory.":
    "U radnom direktoriju poslužitelja nije pronađena .env.local ni .env datoteka.",
  "Settings are read-only. Edit .env.local and restart the server to change them.":
    "Postavke su samo za čitanje. Uredite .env.local i ponovno pokrenite poslužitelj.",
  "Security reminders": "Sigurnosni podsjetnici",
  "Protect sessions": "Zaštitite sesije",
  "Restrict network access": "Ograničite mrežni pristup",
  "Use a dedicated role": "Koristite namjensku ulogu",
  "Set AUTH_SECRET before exposing the dashboard. The login cookie expires after 12 hours.":
    "Postavite AUTH_SECRET prije izlaganja nadzorne ploče. Cookie za prijavu istječe nakon 12 sati.",
  "Terminate TLS in a reverse proxy and bind the app to localhost or a private network when possible.":
    "Prekinite TLS na reverse proxyju i kada je moguće vežite aplikaciju na localhost ili privatnu mrežu.",
  "Prefer a role with only the privileges you need instead of the postgres superuser.":
    "Preferirajte ulogu sa samo potrebnim ovlastima umjesto postgres superusera.",

  // Dashboard
  "Overview of your PostgreSQL server and databases.":
    "Pregled vašeg PostgreSQL poslužitelja i baza podataka.",
  "PostgreSQL connected": "PostgreSQL je povezan",
  "Connection error": "Greška veze",
  "Checking connection": "Provjera veze",
  "Local development": "Lokalni razvoj",
  "Registered databases": "Registrirane baze",
  "In selected database": "U odabranoj bazi",
  "Current database": "Trenutna baza",
  "Total database storage": "Ukupna pohrana baza",
  "Server status": "Status poslužitelja",
  "PostgreSQL instance information": "Informacije o PostgreSQL instanci",
  "Current database activity": "Trenutna aktivnost baze",
  "Active": "Aktivno",
  "Idle": "Neaktivno",
  "Usage": "Iskorištenost",
  "Largest tables": "Najveće tablice",
  "Tables using the most storage in the current database":
    "Tablice koje zauzimaju najviše prostora u trenutnoj bazi",
  "No tables found in this database.": "U ovoj bazi nema tablica.",
  "Quick actions": "Brze radnje",
  "Quickly access your database tools": "Brzi pristup alatima baze podataka",
  "Browse tables": "Pregledaj tablice",
  "Explore your database tables": "Istražite tablice baze podataka",
  "Write and execute SQL queries": "Pišite i izvršavajte SQL upite",
  "Explore API endpoints": "Istražite API endpointe",
  "Manage application settings": "Upravljajte postavkama aplikacije",
  "Server metrics": "Metrike poslužitelja",
  "Server health": "Zdravlje poslužitelja",
  "Healthy": "Zdravo",
  "Degraded": "Otežano",
  "Critical": "Kritično",
  "Recent activity": "Nedavna aktivnost",
  "No recent database errors.": "Nema nedavnih grešaka baze.",
  "View all logs": "Prikaži sve zapisnike",
  "Server time": "Vrijeme poslužitelja",
  "Role": "Uloga",
  "Welcome back": "Dobrodošli natrag",
  "A live overview of your PostgreSQL instance, connections and storage.":
    "Živi pregled PostgreSQL instance, veza i pohrane.",
  "PostgreSQL connection established": "Veza s PostgreSQL uspostavljena",
  "PostgreSQL connection failed": "Veza s PostgreSQL nije uspjela",
  "Connecting to PostgreSQL...": "Povezivanje s PostgreSQL...",

  // Security
  "Encryption, authentication, row-level security and installed extensions.":
    "Enkripcija, autentifikacija, sigurnost na razini redaka i instalirane ekstenzije.",
  "Security score": "Sigurnosna ocjena",
  "Security posture": "Sigurnosno stanje",
  "Connection encryption": "Enkripcija veze",
  "Superusers": "Superuseri",
  "Tables with RLS": "Tablice s RLS-om",
  "Active connections": "Aktivne veze",
  "Encrypted": "Enkriptirano",
  "Unencrypted": "Nekriptirano",
  "Traffic is not encrypted": "Promet nije enkriptiran",
  "Server hardening": "Očvršćivanje poslužitelja",
  "Settings that affect auditing and access.":
    "Postavke koje utječu na reviziju i pristup.",
  "SSL enabled": "SSL uključen",
  "Log connections": "Bilježi veze",
  "Log disconnections": "Bilježi prekide veza",
  "Log statements": "Bilježi naredbe",
  "Row-level security": "Sigurnost na razini redaka",
  "tables have RLS enabled": "tablica ima uključen RLS",
  "Force RLS": "Prisili RLS",
  "Policies": "Pravila",
  "Host-based authentication": "Autentifikacija na razini hosta",
  "Rules from pg_hba.conf, in match order.":
    "Pravila iz pg_hba.conf, redoslijedom podudaranja.",
  "Extensions": "Ekstenzije",
  "installed in": "instalirano u",
  "No user tables found": "Nema korisničkih tablica",
  "Create a table to manage its row-level security.":
    "Stvorite tablicu za upravljanje sigurnošću na razini redaka.",
  "No rules returned": "Nema vraćenih pravila",
  "pg_hba_file_rules is empty or not readable.":
    "pg_hba_file_rules je prazan ili nije čitljiv.",
  "No extensions": "Nema ekstenzija",
  "No extensions are installed in this database.":
    "U ovoj bazi nije instalirana nijedna ekstenzija.",
  "How this dashboard is connected and what the server enforces.":
    "Kako je nadzorna ploča povezana i što poslužitelj primjenjuje.",
  "Password encryption": "Enkripcija lozinke",
  "TLS cipher": "TLS šifra",
  "Data directory": "Direktorij podataka",
  "Administration": "Administracija",
  "Risk checklist": "Popis rizika",
  "Recommended actions": "Preporučene radnje",
  "All good": "Sve je u redu",
  "Needs attention": "Zahtijeva pažnju",
  "Enable SSL on the PostgreSQL server.": "Uključite SSL na PostgreSQL poslužitelju.",
  "Use a dedicated role instead of the postgres superuser.":
    "Koristite namjensku ulogu umjesto postgres superusera.",
  "Enable row-level security where appropriate.":
    "Uključite sigurnost na razini redaka gdje je primjereno.",
  "Avoid trust authentication in pg_hba.conf.":
    "Izbjegavajte trust autentifikaciju u pg_hba.conf.",
  "Password encryption is not enabled.": "Enkripcija lozinke nije uključena.",
  "RLS is disabled on user tables.": "RLS je isključen na korisničkim tablicama.",

  // SQL editor
  "Write and execute SQL directly against any database on this server.":
    "Pišite i izvršavajte SQL izravno na bilo kojoj bazi na ovom poslužitelju.",
  "Query": "Upit",
  "Run query": "Pokreni upit",
  "Running...": "Izvršavanje...",
  "Query failed": "Upit nije uspio",
  "Results": "Rezultati",
  "Run a query to see results": "Pokrenite upit za prikaz rezultata",
  "No query results": "Nema rezultata upita",
  "Write a query above and press Run, or pick one of the templates.":
    "Napišite upit iznad i pritisnite Pokreni ili odaberite predložak.",
  "Executing query...": "Izvršavanje upita...",
  "History": "Povijest",
  "Recent queries on this device": "Nedavni upiti na ovom uređaju",
  "No history yet": "Još nema povijesti",
  "Executed queries are stored locally in this browser.":
    "Izvršeni upiti spremaju se lokalno u ovom pregledniku.",
  "Templates": "Predlošci",
  "Export CSV": "Izvezi CSV",
  "Statement timeout": "Vremensko ograničenje",
  "characters": "znakova",
  "lines": "redaka",
  "Connected to": "Povezano s",
  "Rows affected/returned": "Redaka zahvaćeno/vraćeno",
  "Result truncated to the first 500 rows. Limit your query for the full data set.":
    "Rezultat je skraćen na prvih 500 redaka. Ograničite upit za cijeli skup podataka.",
  "Command completed successfully with no returned rows.":
    "Naredba je uspješno izvršena bez vraćenih redaka.",
  "completed successfully": "uspješno izvršeno",
  "rows affected": "redaka zahvaćeno",
  "List tables": "Popis tablica",
  "Table sizes": "Veličine tablica",
  "Active queries": "Aktivni upiti",
  "Query executed in": "Upit izvršen u",
  "rows": "redaka",
  "or press": "ili pritisnite",
  "to run": "za pokretanje",

  // API docs
  "Every dashboard feature is backed by a Next.js route handler that talks directly to PostgreSQL.":
    "Svaka funkcija nadzorne ploče podržana je Next.js rutom koja izravno komunicira s PostgreSQL-om.",
  "Base URL": "Osnovni URL",
  "Format": "Format",
  "Authentication": "Autentifikacija",
  "JSON request and response bodies": "JSON tijela zahtjeva i odgovora",
  "Bearer token or session cookie": "Bearer token ili session cookie",
  "Keep this dashboard private.": "Držite ovu nadzornu ploču privatnom.",
  "Connect your applications": "Povežite svoje aplikacije",
  "Authenticate once, then reuse the Bearer token from Node.js, React, iOS, Android or any HTTP client.":
    "Autentificirajte se jednom, zatim koristite Bearer token iz Node.js, Reacta, iOsa, Androida ili bilo kojeg HTTP klijenta.",
  "Token lifetime.": "Trajanje tokena.",
  "Tokens expire after 12 hours.": "Tokeni istječu nakon 12 sati.",
  "Request": "Zahtjev",
  "Response": "Odgovor",
  "endpoint": "endpoint",
  "endpoints": "endpointa",
  "Search endpoints...": "Pretraži endpointe...",
  "All endpoints": "Svi endpointi",
  "Quick start": "Brzi početak",
  "Copy code": "Kopiraj kod",
  "Web / JavaScript": "Web / JavaScript",
  "Web (fetch)": "Web (fetch)",
  "React (browser)": "React (preglednik)",
  "Node.js": "Node.js",
  "iOS / Swift": "iOS / Swift",
  "Android / Kotlin": "Android / Kotlin",
  "cURL": "cURL",
  "Step 1": "Korak 1",
  "Step 2": "Korak 2",
  "Step 3": "Korak 3",
  "Log in and get a token": "Prijavite se i preuzmite token",
  "Call any endpoint": "Pozovite bilo koji endpoint",
  "Refresh when it expires": "Osvježite kada istekne",

  // Logs
  "System logs": "Sistemski zapisnici",
  "Database activity": "Aktivnost baze",
  "Recent errors and database health events.":
    "Nedavne greške i događaji zdravlja baze podataka.",
  "All levels": "Sve razine",
  "Errors": "Greške",
  "Warnings": "Upozorenja",
  "No log entries yet.": "Još nema zapisa.",
  "No long-running or blocked queries.": "Nema dugotrajnih ni blokiranih upita.",
  "PID": "PID",
  "Duration": "Trajanje",
  "State": "Stanje",
  "Started": "Započeto",
  "Level": "Razina",
  "Source": "Izvor",
  "Message": "Poruka",
  "Time": "Vrijeme",
  "Clear logs": "Očisti zapisnike",
  "Database checks": "Provjere baze",
  "Long-running query": "Dugotrajan upit",
  "Blocked query": "Blokiran upit",
  "Idle in transaction": "Neaktivno u transakciji",
  "High connection usage": "Visoka iskorištenost veza",
  "Connection pool": "Skup veza",
  "Connection is healthy.": "Veza je ispravna.",

  // Login
  "Administrator login": "Administratorska prijava",
  "Connect with your PostgreSQL role credentials.":
    "Povežite se podacima svoje PostgreSQL uloge.",
  "Connect to database": "Poveži se s bazom",
  "Connecting...": "Povezivanje...",
  "Database host": "Host baze",
  "Database name": "Naziv baze",
  "Username": "Korisničko ime",
  "Enter your PostgreSQL password": "Unesite PostgreSQL lozinku",
  "Sign in": "Prijavi se",
  "Use SSL": "Koristi SSL",
  "Connection is encrypted when the server supports it.":
    "Veza je enkriptirana kada je poslužitelj podržava.",
};

function interpolate(value: string, vars?: Record<string, string | number>) {
  if (!vars) return value;

  return Object.entries(vars).reduce(
    (output, [key, replacement]) =>
      output.replaceAll(`{${key}}`, String(replacement)),
    value,
  );
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored === "hr" || stored === "en") {
      setLocaleState(stored);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    document.cookie = `${LOCALE_STORAGE_KEY}=${next}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const translated = locale === "hr" ? (hr[key] ?? key) : key;
      return interpolate(translated, vars);
    },
    [locale],
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useI18n must be used inside LanguageProvider.");
  }

  return context;
}
