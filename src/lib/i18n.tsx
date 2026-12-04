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

  // Authentication dashboard
  "Manage users, access settings, and connect your applications to the SQL-backed Auth API.":
    "Upravljajte korisnicima i postavkama pristupa te povežite aplikacije sa SQL Auth API-jem.",
  "Demo mode uses sample users stored only in this demo session. Changes here never affect a real database.":
    "Demo način koristi ogledne korisnike pohranjene samo u ovoj demo sesiji. Ove promjene ne utječu na stvarnu bazu.",
  "Auth user management is unavailable until the service is configured.":
    "Upravljanje Auth korisnicima nije dostupno dok ne postavite uslugu.",
  "Open configuration": "Otvori konfiguraciju",
  "Total users": "Ukupno korisnika",
  "Active users": "Aktivni korisnici",
  "Disabled users": "Onemogućeni korisnici",
  "Registered in this Auth service": "Registrirani u ovoj Auth usluzi",
  "Accounts that can sign in": "Računi koji se mogu prijaviti",
  "Sign-in blocked by an administrator": "Administrator je blokirao prijavu",
  "Search and manage accounts stored in your PostgreSQL Auth schema.":
    "Pretražujte račune pohranjene u PostgreSQL Auth shemi i upravljajte njima.",
  "Add user": "Dodaj korisnika",
  "Search by email or name": "Pretraži po e-pošti ili imenu",
  Users: "Korisnici",
  "Demo sandbox": "Demo okruženje",
  "Sample data": "Ogledni podaci",
  "User is disabled": "Onemogućen",
  "User is active": "Aktivan",
  Created: "Stvoreno",
  Sessions: "Sesije",
  "Active sessions": "Aktivne sesije",
  None: "Nijedna",
  Checking: "Provjera",
  Missing: "Nedostaje",
  "SQL schema": "SQL shema",
  "Apply SQL": "Primijeni SQL",
  "At least 12 characters": "Najmanje 12 znakova",
  "Integration example": "Primjer integracije",
  "Runtime grants SQL": "SQL prava za runtime",
  Dismiss: "Zatvori obavijest",
  "Close dialog": "Zatvori dijalog",
  all: "sve",
  active: "aktivni",
  disabled: "onemogućeni",
  "Could not load users": "Nije moguće učitati korisnike",
  "Try another search term or clear the search.":
    "Pokušajte s drugim pojmom ili izbrišite pretragu.",
  "No matching users": "Nema podudarnih korisnika",
  "No users yet": "Još nema korisnika",
  "Create a user to begin managing your Auth accounts.":
    "Stvorite korisnika kako biste počeli upravljati Auth računima.",
  "Loading Auth users…": "Učitavanje Auth korisnika…",
  "Last sign in": "Zadnja prijava",
  Manage: "Upravljaj",
  "Showing {start}–{end} of {total} matching users":
    "Prikazano {start}–{end} od {total} podudarnih korisnika",
  "Page {page} of {pages}": "Stranica {page} od {pages}",
  Previous: "Prethodna",
  Next: "Sljedeća",
  Configuration: "Konfiguracija",
  "Auth service configuration": "Konfiguracija Auth usluge",
  "The Auth API uses a separate restricted database connection from the dashboard's PostgreSQL administrator login.":
    "Auth API koristi zasebnu, ograničenu vezu s bazom, odvojenu od administratorske PostgreSQL prijave u nadzornu ploču.",
  Ready: "Spremno",
  "Setup required": "Potrebno je postavljanje",
  "AUTH_SECRET (32+ characters)": "AUTH_SECRET (najmanje 32 znaka)",
  "Database connection": "Veza s bazom",
  "Registration enabled": "Registracija je uključena",
  "Registration disabled": "Registracija je isključena",
  "Database: {database}": "Baza podataka: {database}",
  Configure: "Postavite",
  "and a unique": "i jedinstveni",
  "in the server's": "u datoteci poslužitelja",
  "then restart the app. Enable public registration only when ready with":
    "zatim ponovno pokrenite aplikaciju. Javnu registraciju uključite tek kada budete spremni, postavljanjem",
  "Secrets are never shown in this browser.":
    "Tajne vrijednosti nikad se ne prikazuju u ovom pregledniku.",
  "Setup steps": "Koraci postavljanja",
  "Install the Auth schema, then configure the runtime connection on your server.":
    "Instalirajte Auth shemu, a zatim konfigurirajte vezu na poslužitelju.",
  "Apply the Auth SQL schema to the selected PostgreSQL database.":
    "Primijenite Auth SQL shemu na odabranu PostgreSQL bazu.",
  "Create a least-privileged login role and apply the grants snippet.":
    "Stvorite prijavnu ulogu s najmanjim potrebnim ovlastima i primijenite SQL dodjelu prava.",
  "Set AUTH_DATABASE_URL and a random AUTH_SECRET, then restart.":
    "Postavite AUTH_DATABASE_URL i nasumičnu vrijednost AUTH_SECRET, a zatim ponovno pokrenite aplikaciju.",
  "Restrict CORS_ORIGIN and only enable public signups when ready.":
    "Ograničite CORS_ORIGIN i uključite javnu registraciju tek kada budete spremni.",
  "Auth SQL schema": "Auth SQL shema",
  'Idempotent setup SQL for the connected "{database}" database.':
    'Idempotentni SQL za postavljanje u povezanoj bazi "{database}".',
  "Copy SQL": "Kopiraj SQL",
  "Creates users, roles, sessions and rate-limit tables in":
    "Stvara tablice korisnika, uloga, sesija i ograničenja broja zahtjeva u",
  "Applying SQL…": "Primjena SQL-a…",
  "Runtime database grants": "Prava pristupa za runtime",
  "Run this after creating a restricted login role for AUTH_DATABASE_URL.":
    "Pokrenite ovo nakon stvaranja ograničene prijavne uloge za AUTH_DATABASE_URL.",
  "Copy grants": "Kopiraj prava",
  Replace: "Zamijenite",
  "with your actual role. Do not connect this service using a PostgreSQL superuser.":
    "svojom stvarnom ulogom. Nemojte povezivati ovu uslugu kao PostgreSQL superuser.",
  "Connect an application": "Povežite aplikaciju",
  "Use the REST endpoints from a web, mobile, or server application.":
    "REST endpointima pristupajte iz web, mobilne ili poslužiteljske aplikacije.",
  "Copy example": "Kopiraj primjer",
  "For browser apps, store bearer tokens behind your own server in an HTTP-only, Secure cookie—not in":
    "Za web-aplikacije pohranjujte bearer tokene na vlastitom poslužitelju u HTTP-only, Secure kolačić, a ne u",
  "Available endpoints": "Dostupni endpointi",
  "This API is separate from the dashboard administrator session.":
    "Ovaj API odvojen je od administratorske sesije nadzorne ploče.",
  "Create an account. Disabled until AUTH_ALLOW_SIGNUPS=true.":
    "Stvara račun. Dostupno tek kada postavite AUTH_ALLOW_SIGNUPS=true.",
  "Verify an email and password; return a 12-hour bearer token.":
    "Provjerava e-poštu i lozinku te vraća bearer token valjan 12 sati.",
  "Validate a token and return the user profile and roles.":
    "Provjerava token i vraća korisnički profil i uloge.",
  "Revoke the current bearer token.": "Opoziva trenutačni bearer token.",
  "API documentation": "API dokumentacija",
  "Provider capabilities": "Mogućnosti pružatelja prijave",
  "Only supported features are presented as active.":
    "Kao dostupne prikazane su samo podržane mogućnosti.",
  "Email and password": "E-pošta i lozinka",
  "Available with this SQL-backed Auth API.":
    "Dostupno putem ovog Auth API-ja koji koristi SQL.",
  "Password reset email": "E-pošta za poništavanje lozinke",
  "Not implemented; SMTP delivery needs separate setup.":
    "Još nije implementirano; slanje e-pošte putem SMTP-a zahtijeva zasebno postavljanje.",
  "OIDC providers": "OIDC pružatelji prijave",
  "Not implemented; external identity providers are not connected.":
    "Još nije implementirano; vanjski pružatelji identiteta nisu povezani.",
  Available: "Dostupno",
  "Not configured": "Nije konfigurirano",
  "Use HTTPS, a strong AUTH_SECRET, a restricted database role, and a specific CORS_ORIGIN before exposing this API to other networks.":
    "Prije izlaganja ovog API-ja drugim mrežama koristite HTTPS, snažan AUTH_SECRET, ograničenu ulogu baze i točno određen CORS_ORIGIN.",
  "Add Auth user": "Dodaj Auth korisnika",
  "Create an account directly. The user will not receive an email.":
    "Izravno stvara račun. Korisnik neće primiti e-poštu.",
  "Create user": "Stvori korisnika",
  "Creating…": "Stvaranje…",
  Email: "E-pošta",
  "Display name": "Ime za prikaz",
  "Initial password": "Početna lozinka",
  "At least 12 characters. Share it through a secure channel.":
    "Najmanje 12 znakova. Podijelite je sigurnim kanalom.",
  "Manage user": "Upravljanje korisnikom",
  "User ID": "ID korisnika",
  Never: "Nikad",
  Roles: "Uloge",
  Profile: "Profil",
  "Set a new password": "Postavite novu lozinku",
  "New password": "Nova lozinka",
  "Reset password": "Poništi lozinku",
  "Changing the password revokes all current sessions.":
    "Promjena lozinke opoziva sve trenutačne sesije.",
  "Enable user": "Omogući korisnika",
  "Disable user": "Onemogući korisnika",
  "Revoke sessions": "Opozovi sesije",
  "Delete user": "Izbriši korisnika",
  "Clipboard access was denied by the browser.":
    "Preglednik je odbio pristup međuspremniku.",
  "Applying Auth SQL is disabled in the demo sandbox.":
    "Primjena Auth SQL-a onemogućena je u demo okruženju.",
  'Apply the Auth schema SQL to "{database}"? This creates tables in the connected database.':
    'Primijeniti Auth SQL shemu na bazu "{database}"? Time će se stvoriti tablice u povezanoj bazi.',
  'Auth schema SQL applied to "{database}".':
    'Auth SQL shema primijenjena je na bazu "{database}".',
  "{label} copied.": "{label} kopirano.",
  "Could not check Auth API readiness.":
    "Nije moguće provjeriti spremnost Auth API-ja.",
  "Could not load Auth users.": "Nije moguće učitati Auth korisnike.",
  "Could not apply the Auth schema.": "Nije moguće primijeniti Auth shemu.",
  "Could not create the user.": "Nije moguće stvoriti korisnika.",
  "Could not update the user.": "Nije moguće ažurirati korisnika.",
  "User created.": "Korisnik je stvoren.",
  "User profile updated.": "Korisnički profil je ažuriran.",
  "Password changed and existing sessions revoked.":
    "Lozinka je promijenjena, a postojeće sesije opozvane.",
  "User disabled and sessions revoked.":
    "Korisnik je onemogućen, a njegove sesije opozvane.",
  "User enabled.": "Korisnik je omogućen.",
  "All active sessions revoked.": "Sve aktivne sesije su opozvane.",
  "Permanently delete {email}? Their Auth sessions will also be deleted.":
    "Trajno izbrisati korisnika {email}? Izbrisat će se i njegove Auth sesije.",
  "User deleted.": "Korisnik je izbrisan.",
  "Dashboard session required.": "Potrebna je sesija nadzorne ploče.",
  "Enter a valid email address.": "Unesite valjanu adresu e-pošte.",
  "Display name must be between 1 and 100 characters.":
    "Ime za prikaz mora imati od 1 do 100 znakova.",
  "Password must be at least 12 characters and no more than 1024 bytes.":
    "Lozinka mora imati najmanje 12 znakova i najviše 1024 bajta.",
  "A user with that email address already exists.":
    "Korisnik s tom adresom e-pošte već postoji.",
  "A valid user id is required.": "Potreban je valjan ID korisnika.",
  "A disabled status is required.": "Potrebno je odrediti status onemogućavanja.",
  "Unsupported user action.": "Radnja za korisnika nije podržana.",
  "User not found.": "Korisnik nije pronađen.",
  "Confirm user deletion first.": "Najprije potvrdite brisanje korisnika.",
  "Unsupported user status filter.": "Odabrani filtar korisnika nije podržan.",
  "Page must be a positive integer.": "Broj stranice mora biti pozitivan cijeli broj.",
  "Failed to fetch": "Nije moguće povezati se s poslužiteljem.",
  "Set AUTH_DATABASE_URL to a restricted PostgreSQL connection for the Auth API.":
    "Postavite AUTH_DATABASE_URL na ograničenu PostgreSQL vezu za Auth API.",
  "Set AUTH_SECRET to a random value of at least 32 characters before enabling the Auth API.":
    "Prije uključivanja Auth API-ja postavite AUTH_SECRET na nasumičnu vrijednost od najmanje 32 znaka.",
  "Could not connect to AUTH_DATABASE_URL. Check the URL and database permissions.":
    "Nije moguće povezati se putem AUTH_DATABASE_URL. Provjerite URL i dopuštenja baze.",
  "Auth SQL schema is missing. Apply the setup SQL from the Authentication page.":
    "Nedostaje Auth SQL shema. Primijenite SQL za postavljanje na stranici Autentikacija.",
  "The Auth API is temporarily unavailable. Check its database configuration.":
    "Auth API trenutačno nije dostupan. Provjerite konfiguraciju baze.",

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
