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
  "Tables & rows": "Tablice i retci",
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
  "Application Auth API": "API autentifikacije aplikacije",
  "Users & roles": "Korisnici i uloge",
  SQL: "SQL",
  "Preferences": "Postavke",
  "Account": "Račun",
  "Database": "Baza podataka",
  "Storage": "Pohrana",
  "Connections": "Veze",
  "Tables": "Tablice",
  "Uptime": "Vrijeme rada",
  "Version": "Verzija",
  "Host": "Poslužitelj",
  "Port": "Priključak",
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
  "fastpath function call": "poziv funkcije fastpath",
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

  // Dashboard screens
  "Dashboard data could not be loaded.": "Nije moguće učitati podatke nadzorne ploče.",
  "Could not connect to PostgreSQL.": "Nije moguće povezati se s PostgreSQL-om.",
  "Interactive demo": "Interaktivni demo",
  "Isolated sample data": "Izolirani ogledni podaci",
  "Dashboard error": "Pogreška nadzorne ploče",
  "active connections": "aktivnih veza",
  "Sample PostgreSQL instance information": "Informacije o oglednoj PostgreSQL instanci",
  Engine: "Pogon",
  "Demo environment ready": "Demo okruženje je spremno",
  "This interactive sandbox uses isolated sample data. No PostgreSQL server is connected.":
    "Ovo interaktivno okruženje koristi izolirane ogledne podatke. Nije povezan PostgreSQL poslužitelj.",
  "Connected to {database}. Server information loaded successfully.":
    "Povezano s bazom {database}. Podaci o poslužitelju uspješno su učitani.",
  "Waiting for server information.": "Čekanje informacija o poslužitelju.",
  max: "maks.",
  "Loading tables...": "Učitavanje tablica...",
  "Waiting for server": "Čekanje poslužitelja",
  "Could not load databases.": "Nije moguće učitati baze podataka.",
  "Could not create database.": "Nije moguće stvoriti bazu podataka.",
  "Could not delete database.": "Nije moguće izbrisati bazu podataka.",
  "Create database": "Stvori bazu podataka",
  "Delete database": "Izbriši bazu podataka",
  "An unexpected error occurred.": "Došlo je do neočekivane pogreške.",
  'Delete database "{name}"?\n\nAll data in this database will be permanently lost.':
    'Izbrisati bazu "{name}"?\n\nSvi podaci u ovoj bazi bit će trajno izgubljeni.',
  "View and manage PostgreSQL databases.": "Pregledavajte PostgreSQL baze podataka i upravljajte njima.",
  "Close error": "Zatvori pogrešku",
  "Close notification": "Zatvori obavijest",
  "Total databases": "Ukupno baza podataka",
  "Databases on this PostgreSQL server": "Baze podataka na ovom PostgreSQL poslužitelju",
  "Total storage": "Ukupna pohrana",
  "Combined database size": "Ukupna veličina baza podataka",
  "All databases": "Sve baze podataka",
  "List of databases on the connected PostgreSQL server.":
    "Popis baza podataka na povezanom PostgreSQL poslužitelju.",
  "Search databases...": "Pretraži baze podataka...",
  "Loading databases...": "Učitavanje baza podataka...",
  "PostgreSQL database": "PostgreSQL baza podataka",
  Allowed: "Dopušteno",
  "System database": "Sistemska baza podataka",
  "Deleting...": "Brisanje...",
  "No databases match your search.": "Nijedna baza podataka ne odgovara pretraživanju.",
  "No databases found.": "Nije pronađena nijedna baza podataka.",
  "Showing {filtered} of {total} databases": "Prikazano {filtered} od {total} baza podataka",
  "Create a new PostgreSQL database.": "Stvorite novu PostgreSQL bazu podataka.",
  "Use letters, numbers, _ or -. The name must start with a letter or underscore.":
    "Koristite slova, brojeve, _ ili -. Naziv mora počinjati slovom ili podvlakom.",
  "Creating...": "Stvaranje...",
  "Could not load backups.": "Nije moguće učitati sigurnosne kopije.",
  "Could not create backup.": "Nije moguće stvoriti sigurnosnu kopiju.",
  "Could not delete backup.": "Nije moguće izbrisati sigurnosnu kopiju.",
  "Could not restore backup.": "Nije moguće vratiti sigurnosnu kopiju.",
  "Backup created.": "Sigurnosna kopija je stvorena.",
  "Backup deleted.": "Sigurnosna kopija je izbrisana.",
  "Backup restored.": "Sigurnosna kopija je vraćena.",
  'Delete backup "{name}"?\n\nThis removes the file from disk and cannot be undone.':
    'Izbrisati sigurnosnu kopiju "{name}"?\n\nDatoteka će biti uklonjena s diska. Ova se radnja ne može poništiti.',
  "Create plain-SQL dumps with pg_dump and restore them into a new database.":
    "Stvarajte sigurnosne kopije u običnom SQL formatu pomoću pg_dumpa i vraćajte ih u novu bazu.",
  "PostgreSQL client tools are missing.": "Nedostaju PostgreSQL klijentski alati.",
  "is needed to create backups.": "potreban je za stvaranje sigurnosnih kopija.",
  "is needed to restore them.": "potreban je za njihovo vraćanje.",
  "Install the client tools or set": "Instalirajte klijentske alate ili postavite",
  "Backup files": "Datoteke sigurnosnih kopija",
  "SQL dumps in the backup folder": "SQL kopije u mapi sigurnosnih kopija",
  "On local disk": "Na lokalnom disku",
  "Latest backup": "Najnovija sigurnosna kopija",
  "No backups yet": "Još nema sigurnosnih kopija",
  "Total size": "Ukupna veličina",
  "No databases found": "Nije pronađena nijedna baza podataka",
  "Stored backups": "Pohranjene sigurnosne kopije",
  "Restore backup": "Vrati sigurnosnu kopiju",
  "Client tools": "Klijentski alati",
  Partial: "Djelomično",
  "no pg_dump": "pg_dump nije dostupan",
  "no psql": "psql nije dostupan",
  "pg_dump ready": "pg_dump je dostupan",
  "pg_dump missing": "pg_dump nedostaje",
  File: "Datoteka",
  "Download backup": "Preuzmi sigurnosnu kopiju",
  Restore: "Vrati",
  "Create your first backup using the form on the right.":
    "Stvorite prvu sigurnosnu kopiju pomoću obrasca s desne strane.",
  "Create backup": "Stvori sigurnosnu kopiju",
  "Runs pg_dump with --no-owner and --no-privileges.":
    "Pokreće pg_dump s opcijama --no-owner i --no-privileges.",
  "Working...": "Obrada...",
  "Dumps are written to": "Sigurnosne kopije spremaju se u",
  ". Large databases may take a while; the request times out after 10 minutes.":
    ". Velike baze mogu se obrađivati dulje; zahtjev istječe nakon 10 minuta.",
  "Restore safety": "Sigurnost vraćanja",
  "Restores are non-destructive.": "Vraćanje ne briše postojeće podatke.",
  "A restore always creates a new database. Existing databases are never overwritten.":
    "Vraćanje uvijek stvara novu bazu podataka. Postojeće baze nikad se ne prepisuju.",
  "If psql fails, the new database is dropped again so no partial restore is left behind.":
    "Ako psql ne uspije, novostvorena baza se uklanja kako ne bi ostalo djelomično vraćanje.",
  "Restore {name} into a brand-new database.":
    "Vrati {name} u potpuno novu bazu podataka.",
  "Restoring...": "Vraćanje...",
  "New database name": "Naziv nove baze podataka",
  "Must not already exist. Letters, numbers, underscores and dashes only.":
    "Naziv još ne smije postojati. Dopuštena su samo slova, brojevi, podvlake i crtice.",
  "Runtime configuration, server information and connection diagnostics.":
    "Konfiguracija aplikacije, informacije o poslužitelju i dijagnostika veze.",
  Theme: "Tema",
  "Croatian / English": "Hrvatski / engleski",
  "Values from your current login session.": "Vrijednosti iz trenutačne sesije prijave.",
  "•••••••• (configured)": "•••••••• (postavljeno)",
  "not set": "nije postavljeno",
  "Connection passwords come from the login session. The environment viewer can reveal values stored on the server.":
    "Lozinke za vezu preuzimaju se iz sesije prijave. Preglednik okruženja može prikazati vrijednosti pohranjene na poslužitelju.",
  Since: "Od",
  idle: "neaktivno",
  waiting: "na čekanju",
  "Database size": "Veličina baze podataka",
  "Pool connections": "Veze u skupu",
  "Read-only values from current_setting().": "Vrijednosti samo za čitanje iz current_setting().",
  Timezone: "Vremenska zona",
  "Max connections": "Najveći broj veza",
  "Shared buffers": "Dijeljeni međuspremnici",
  "Work mem": "Radna memorija",
  "Maintenance work mem": "Radna memorija za održavanje",
  "Idle transaction timeout": "Vremensko ograničenje neaktivne transakcije",
  "Default isolation": "Zadana razina izolacije",
  SSL: "SSL",
  Total: "Ukupno",
  Waiting: "Na čekanju",
  Maximum: "Maksimum",
  Platform: "Platforma",
  "Backup directory": "Mapa sigurnosnih kopija",
  "This dashboard is a privileged tool. Treat it like a database console.":
    "Ova nadzorna ploča ima visoke ovlasti. Koristite je kao konzolu baze podataka.",
  "Settings are read-only. Edit": "Postavke su samo za čitanje. Uredite",
  "and restart the server to change them.": "i ponovno pokrenite poslužitelj kako biste ih promijenili.",
  "Read from": "Učitano iz",
  "Configuration used by the dashboard server.": "Konfiguracija koju koristi poslužitelj nadzorne ploče.",
  "No environment files were found in the server working directory.":
    "U radnoj mapi poslužitelja nije pronađena nijedna datoteka okruženja.",
  "Anyone who can read this page can see them.": "Svatko tko može pristupiti ovoj stranici može ih vidjeti.",
  "Loading settings...": "Učitavanje postavki...",
  "All sources": "Svi izvori",
  "Deadlocks": "Zastoji",
  "Application logs": "Zapisnici aplikacije",
  "Could not load logs.": "Nije moguće učitati zapisnike.",
  "Could not clear logs.": "Nije moguće očistiti zapisnike.",
  "Blocked by": "Blokira",
  "idle in transaction": "neaktivno u transakciji",
  "Review configuration": "Pregledaj konfiguraciju",
  "Next.js process runtime.": "Okruženje izvođenja procesa Next.js.",
  "{usage}% of the maximum in use": "{usage}% najvećeg kapaciteta je zauzeto",
  "Interactive sample data": "Interaktivni ogledni podaci",
  "Auth schema SQL": "SQL shema Auth usluge",
  "Could not start the demo.": "Nije moguće pokrenuti demo.",
  "Starting demo...": "Pokretanje demo načina...",
  "Try demo": "Isprobaj demo",
  "Want to explore before connecting?":
    "Želite li isprobati prije povezivanja?",
  "Switch to Croatian": "Prebaci na hrvatski",
  "Switch to English": "Prebaci na engleski",
  "Login failed.": "Prijava nije uspjela.",
  "localhost or db.example.com": "localhost ili db.example.com",
  "Hide password": "Sakrij lozinku",
  "Show password": "Prikaži lozinku",
  "Prefer (use SSL when available)": "Preferiraj (koristi SSL ako je dostupan)",
  "Require SSL": "Obavezno koristi SSL",
  "Disable SSL": "Onemogući SSL",
  "Your credentials are encrypted in an HTTP-only session cookie and used only to connect to your PostgreSQL server. They are never stored in the browser.":
    "Vaše vjerodajnice šifriraju se u HTTP-only kolačiću sesije i koriste se samo za povezivanje s PostgreSQL poslužiteljem. Nikad se ne pohranjuju u pregledniku.",
  "Connect to your server to continue": "Povežite se s poslužiteljem za nastavak",
  "Administrator login — use your PostgreSQL role credentials.":
    "Prijava administratora — koristite vjerodajnice svoje PostgreSQL uloge.",
  "Self-hosted · Your data stays on your server":
    "Samostalno hostirano · Vaši podaci ostaju na vašem poslužitelju",
  "Node runtime": "Node.js okruženje",
  "It exposes privileged operations such as DROP DATABASE, ALTER ROLE and arbitrary SQL. Log in first, keep the token secret, and terminate TLS in a reverse proxy before exposing the API to the internet.":
    "Izlaže operacije s visokim ovlastima, poput DROP DATABASE, ALTER ROLE i proizvoljnog SQL-a. Najprije se prijavite, čuvajte token kao tajnu i postavite TLS posrednički poslužitelj prije izlaganja API-ja internetu.",
  "Working samples for iOS, Android, React and plain web.":
    "Primjeri za iOS, Android, React i obične web-stranice.",
  "Swift + URLSession. Keep the token in Keychain.":
    "Swift + URLSession. Čuvajte token u Keychainu.",
  "Kotlin + OkHttp. Keep the token in encrypted storage.":
    "Kotlin + OkHttp. Čuvajte token u šifriranoj pohrani.",
  "React component. Configure CORS_ORIGIN.": "React komponenta. Postavite CORS_ORIGIN.",
  "Plain HTML + JavaScript. No extra package.": "Obični HTML + JavaScript. Nije potreban dodatni paket.",
  "Native iOS/Android apps do not need CORS; browser apps should set":
    "Izvornim iOS/Android aplikacijama ne treba CORS; pregledničke aplikacije trebaju postaviti",
  "to their origin. Browser-held administrator tokens are powerful—use a restricted read-only role or a server-side proxy for production.":
    "na adresu svog podrijetla. Administratorski tokeni u pregledniku imaju visoke ovlasti — u produkciji koristite ograničenu ulogu samo za čitanje ili poslužiteljski proxy.",
  "{count} {endpoints}": "{count} {endpoints}",
  "Dashboard & health": "Nadzorna ploča i ispravnost",
  "Validate PostgreSQL administrator credentials and return a dashboard session token.":
    "Provjerava administratorske vjerodajnice PostgreSQL-a i vraća token sesije nadzorne ploče.",
  "This endpoint is for the dashboard's database administrator session, not end-user authentication. Do not send database administrator credentials from an end-user app.":
    "Ova krajnja točka služi za administratorsku sesiju baze nadzorne ploče, a ne za autentifikaciju krajnjih korisnika. Nemojte slati administratorske vjerodajnice iz aplikacije krajnjeg korisnika.",
  "Return the current session, role, server version and database size.":
    "Vraća trenutačnu sesiju, ulogu, verziju poslužitelja i veličinu baze.",
  "Clear the HTTP-only session cookie.": "Briše HTTP-only kolačić sesije.",
  "Open a fresh connection and run SELECT 1. Returns latency, server details and database error when it cannot connect.":
    "Otvara novu vezu i izvršava SELECT 1. Vraća latenciju, pojedinosti poslužitelja i pogrešku baze ako se ne može povezati.",
  "Create an application user in pgm_auth and issue a 12-hour opaque bearer token.":
    "Stvara korisnika aplikacije u pgm_auth i izdaje neprozirni bearer token valjan 12 sati.",
  "Requires AUTH_DATABASE_URL, a 32+ character AUTH_SECRET, the Auth SQL schema, and AUTH_ALLOW_SIGNUPS=true. Passwords are hashed with scrypt; stored sessions contain only a token hash.":
    "Potrebni su AUTH_DATABASE_URL, AUTH_SECRET od najmanje 32 znaka, SQL shema Auth usluge i AUTH_ALLOW_SIGNUPS=true. Lozinke se sažimaju algoritmom scrypt; pohranjene sesije sadrže samo sažetak tokena.",
  "Verify an application user's email and password and issue a bearer token.":
    "Provjerava adresu e-pošte i lozinku korisnika aplikacije te izdaje bearer token.",
  "Return the current application user and assigned roles.": "Vraća trenutačnog korisnika aplikacije i dodijeljene uloge.",
  "Send Authorization: Bearer <token>. Tokens expire after 12 hours.": "Šaljite Authorization: Bearer <token>. Tokeni istječu nakon 12 sati.",
  "Revoke the bearer token so it cannot be used again.": "Opoziva bearer token kako se više ne bi mogao koristiti.",
  "Send Authorization: Bearer <token>.": "Šaljite Authorization: Bearer <token>.",
  "Server metrics, database count, connection pool usage, storage and the five largest tables.":
    "Metrike poslužitelja, broj baza, iskorištenost skupa veza, pohrana i pet najvećih tablica.",
  "Check that PostgreSQL responds. Notifications use only database failures and queries that cannot proceed.":
    "Provjerava odgovara li PostgreSQL. Obavijesti se prikazuju samo za pogreške baze i upite koji se ne mogu nastaviti.",
  "Application log entries, active database activity and database statistics. ?limit=200.":
    "Zapisi aplikacije, trenutačna aktivnost baze i statistika baze. ?limit=200.",
  "Clear in-memory application log entries.": "Briše zapise aplikacije iz memorije.",
  "List every non-template database with size and connection flag.":
    "Prikazuje sve baze koje nisu predlošci, njihovu veličinu i dopuštenje za povezivanje.",
  "Create a database.": "Stvara bazu podataka.",
  "Names must match /^[a-zA-Z_][a-zA-Z0-9_-]{0,62}$/ and be unique.":
    "Naziv mora odgovarati obrascu /^[a-zA-Z_][a-zA-Z0-9_-]{0,62}$/ i biti jedinstven.",
  "Drop a database with FORCE.": "Uklanja bazu podataka pomoću FORCE.",
  "postgres, template0 and template1 are protected. This permanently deletes data.":
    "Baze postgres, template0 i template1 zaštićene su. Ovim se podaci trajno brišu.",
  "List tables and schemas in the current or selected database.":
    "Prikazuje tablice i sheme u trenutačnoj ili odabranoj bazi.",
  "Create a table with a validated column builder.": "Stvara tablicu pomoću provjerenog alata za izradu stupaca.",
  "Identifiers are quoted. Types and default expressions are validated.":
    "Identifikatori se navode pod navodnicima. Vrste i zadani izrazi se provjeravaju.",
  "Drop a table permanently.": "Trajno uklanja tablicu.",
  "Return column metadata, primary key columns, paginated rows and total row count.":
    "Vraća metapodatke stupaca, stupce primarnog ključa, straničene retke i ukupan broj redaka.",
  "Insert, update or delete rows. Updates and deletes require a primary key.":
    "Umeće, ažurira ili briše retke. Za ažuriranje i brisanje potreban je primarni ključ.",
  "action is insert, update or delete. Values are parameterized; identifiers are quoted.":
    "Radnja može biti insert, update ili delete. Vrijednosti se parametriziraju, a identifikatori navode pod navodnicima.",
  "Return table RLS/Force RLS state, policies and available database roles.":
    "Vraća stanje RLS-a i prisilnog RLS-a tablice, pravila i dostupne uloge baze.",
  "Enable/disable RLS or Force RLS, or create, edit and delete policies.":
    "Uključuje ili isključuje RLS ili prisilni RLS te stvara, uređuje i briše pravila.",
  "Policy actions are save-policy and delete-policy. Policy expressions are PostgreSQL boolean expressions; review them before saving.":
    "Radnje pravila su save-policy i delete-policy. Izrazi pravila su Booleovi izrazi PostgreSQL-a; pregledajte ih prije spremanja.",
  "Return columns, indexes and primary key, unique, check and foreign-key constraints.":
    "Vraća stupce, indekse te ograničenja primarnog ključa, jedinstvenosti, provjere i stranog ključa.",
  "Add, update or remove columns; create/drop indexes; create/drop constraints.":
    "Dodaje, ažurira ili uklanja stupce; stvara ili uklanja indekse i ograničenja.",
  "Other actions include add-column, update-column, drop-column, drop-index, create-constraint and drop-constraint. Column/index/constraint removals require confirmed: true and never use CASCADE.":
    "Ostale radnje uključuju add-column, update-column, drop-column, drop-index, create-constraint i drop-constraint. Za uklanjanje stupaca, indeksa ili ograničenja potrebno je confirmed: true; CASCADE se nikad ne koristi.",
  "Execute one or more PostgreSQL statements, including DDL and DML, against a selected database with a 15s statement timeout.":
    "Izvršava jednu ili više PostgreSQL naredbi, uključujući DDL i DML, nad odabranom bazom uz vremensko ograničenje naredbe od 15 s.",
  "Accepts any SQL allowed by the connected PostgreSQL role. SQL is limited to 100,000 characters; query results are capped at 500 rows per statement.":
    "Prihvaća svaki SQL koji je dopušten povezanoj PostgreSQL ulozi. SQL je ograničen na 100 000 znakova, a rezultati upita na 500 redaka po naredbi.",
  "List roles, attributes, connection limits and memberships.":
    "Prikazuje uloge, atribute, ograničenja veza i članstva.",
  "Create a role.": "Stvara ulogu.",
  "Change password, login flag or connection limit.":
    "Mijenja lozinku, dopuštenje za prijavu ili ograničenje veza.",
  "Drop a role. Owned objects must be reassigned first.":
    "Uklanja ulogu. Najprije je potrebno preraspodijeliti objekte koje posjeduje.",
  "pg_* roles and the role used by the dashboard are protected.":
    "Uloge pg_* i uloga koju koristi nadzorna ploča zaštićene su.",
  "SSL/TLS status, password encryption, role counts, row-level security, pg_hba rules (superuser only) and installed extensions.":
    "Stanje SSL/TLS-a, šifriranje lozinki, broj uloga, sigurnost na razini redaka, pravila pg_hba (samo superkorisnik) i instalirana proširenja.",
  "List SQL backups and report whether pg_dump and psql are available.":
    "Prikazuje SQL sigurnosne kopije i dostupnost alata pg_dump i psql.",
  "Create a backup, delete a backup, or restore into a brand-new database.":
    "Stvara ili briše sigurnosnu kopiju ili je vraća u potpuno novu bazu.",
  "Restore never overwrites an existing database; it drops the new target again if psql fails.":
    "Vraćanje nikad ne prepisuje postojeću bazu; ako psql ne uspije, uklanja novu ciljnu bazu.",
  "Download a backup as an SQL attachment.": "Preuzima sigurnosnu kopiju kao SQL datoteku.",
  "Sanitized connection configuration, server runtime settings, app runtime information and pool statistics. Password is never returned.":
    "Pročišćena konfiguracija veze, postavke okruženja poslužitelja, informacije o aplikaciji i statistika skupa veza. Lozinka se nikad ne vraća.",
  "Read .env.local or .env with sensitive values masked. ?reveal=1 reveals values to an authenticated administrator.":
    "Čita .env.local ili .env uz maskiranje osjetljivih vrijednosti. ?reveal=1 prikazuje vrijednosti prijavljenom administratoru.",

  // Database, SQL, security and role management
  "Build tables, change schemas, manage data and run PostgreSQL statements.":
    "Stvarajte tablice, mijenjajte sheme, upravljajte podacima i izvršavajte PostgreSQL naredbe.",
  "-- Write PostgreSQL here": "-- Ovdje napišite PostgreSQL naredbu",
  "15s timeout · up to 100,000 characters": "Vremensko ograničenje 15 s · najviše 100 000 znakova",
  "Add a new row to": "Dodajte novi redak u",
  "Add column": "Dodaj stupac",
  "Add constraint": "Dodaj ograničenje",
  "Add filter": "Dodaj filtar",
  "Add, rename, and alter columns. Destructive changes never use CASCADE.":
    "Dodajte, preimenujte i izmijenite stupce. Destruktivne promjene nikad ne koriste CASCADE.",
  Add: "Dodaj",
  Address: "Adresa",
  "Allow creating new databases.": "Dopusti stvaranje novih baza podataka.",
  "Allow managing other roles.": "Dopusti upravljanje drugim ulogama.",
  "Allow this role to open database sessions.": "Dopusti ovoj ulozi otvaranje sesija baze podataka.",
  "(optional for non-login roles)": "(neobavezno za uloge bez prijave)",
  "Adding...": "Dodavanje...",
  "Add a namespace for related database objects": "Dodajte prostor naziva za povezane objekte baze",
  "Add a record and return its generated values": "Dodajte zapis i vratite generirane vrijednosti",
  "Add a column": "Dodaj stupac",
  "Change a record by its primary key": "Promijenite zapis prema primarnom ključu",
  "Create an orders table with a customer foreign key":
    "Stvara tablicu narudžbi sa stranim ključem na kupca",
  "Create related table": "Stvori povezanu tablicu",
  "Create schema": "Stvori shemu",
  "Create view": "Stvori pogled",
  "Delete a record by its primary key": "Izbrišite zapis prema primarnom ključu",
  "Find the largest user tables": "Pronađite najveće korisničke tablice",
  "Inspect column types and defaults": "Pregledajte vrste stupaca i zadane vrijednosti",
  "Inspect currently running statements": "Pregledajte trenutačno pokrenute naredbe",
  Inspect: "Pregled",
  "List tables and views outside system schemas":
    "Prikažite tablice i poglede izvan sistemskih shema",
  "Read a limited set of rows": "Pročitajte ograničen broj redaka",
  "Save a reusable query as a view": "Spremite upit za ponovnu uporabu kao pogled",
  "Select rows": "Dohvati retke",
  "Speed up lookups on a column": "Ubrzajte pretraživanje prema stupcu",
  "Table, primary key, unique email and timestamp":
    "Tablica, primarni ključ, jedinstvena adresa e-pošte i vremenska oznaka",
  "Update row": "Ažuriraj redak",
  "Delete row": "Izbriši redak",
  "View columns": "Prikaži stupce",
  "Validate allowed values with a check constraint":
    "Provjerava dopuštene vrijednosti pomoću ograničenja CHECK",
  "Change an existing table definition": "Mijenja postojeću definiciju tablice",
  Attributes: "Atributi",
  "Apply row policies to the table owner as well.": "Primijeni pravila redaka i na vlasnika tablice.",
  "Authenticated role can read": "Autentificirana uloga može čitati",
  "Can log in": "Može se prijaviti",
  "Can open sessions": "Može otvarati sesije",
  "Cancel edit": "Odustani od uređivanja",
  Change: "Promijenite",
  "Check expression": "Izraz provjere",
  Check: "Provjera",
  "Choose a template to load it into the SQL editor. Review and adjust it before running.":
    "Odaberite predložak za učitavanje u SQL uređivač. Pregledajte ga i prilagodite prije pokretanja.",
  "Clear history": "Očisti povijest",
  "Column name": "Naziv stupca",
  Column: "Stupac",
  Columns: "Stupci",
  "Columns · {table}": "Stupci · {table}",
  Command: "Naredba",
  "Connected as": "Povezano kao",
  "Connected to local server": "Povezano s lokalnim poslužiteljem",
  "Connection limit": "Ograničenje veza",
  "Constraint name": "Naziv ograničenja",
  Constraints: "Ograničenja",
  "Could not create role.": "Nije moguće stvoriti ulogu.",
  "Could not create the table.": "Nije moguće stvoriti tablicu.",
  "Could not delete role.": "Nije moguće izbrisati ulogu.",
  "Could not delete rows.": "Nije moguće izbrisati retke.",
  "Could not drop the table.": "Nije moguće ukloniti tablicu.",
  "Could not insert the row.": "Nije moguće umetnuti redak.",
  "Could not load roles.": "Nije moguće učitati uloge.",
  "Could not load row-level security.": "Nije moguće učitati sigurnost na razini redaka.",
  "Could not load security information.": "Nije moguće učitati sigurnosne podatke.",
  "Could not load table data.": "Nije moguće učitati podatke tablice.",
  "Could not load table structure.": "Nije moguće učitati strukturu tablice.",
  "Could not load tables.": "Nije moguće učitati tablice.",
  "Could not update role.": "Nije moguće ažurirati ulogu.",
  "Could not update table security.": "Nije moguće ažurirati sigurnosne postavke tablice.",
  "Could not update table structure.": "Nije moguće ažurirati strukturu tablice.",
  "Could not update the row.": "Nije moguće ažurirati redak.",
  "Create a PostgreSQL role and choose its capabilities.":
    "Stvorite PostgreSQL ulogu i odaberite njezine mogućnosti.",
  "Create databases": "Stvaranje baza podataka",
  "Create index": "Stvori indeks",
  "Create indexes for query performance and uniqueness.":
    "Stvorite indekse radi učinkovitijih upita i jedinstvenosti.",
  "Create policy": "Stvori pravilo",
  "Create role": "Stvori ulogu",
  "Create roles": "Stvaranje uloga",
  "Create row-level access rules for database roles.":
    "Stvorite pravila pristupa redcima za uloge baze podataka.",
  "Create table": "Stvori tablicu",
  "Custom policy": "Prilagođeno pravilo",
  "Data type": "Vrsta podataka",
  Data: "Podaci",
  Default: "Zadana vrijednost",
  "Default value": "Zadana vrijednost",
  "Default: now(), 0, 'text'": "Zadano: now(), 0, 'text'",
  "Defaults accept numeric values, quoted strings, booleans, NULL, now(), and UUID generators.":
    "Zadane vrijednosti mogu biti brojevi, tekst pod navodnicima, logičke vrijednosti, NULL, now() i UUID generatori.",
  'Delete policy "{name}"?': 'Izbrisati pravilo "{name}"?',
  "Delete policy {name}": "Izbriši pravilo {name}",
  'Delete role "{name}"?\n\nMake sure the role does not own database objects. This cannot be undone.':
    'Izbrisati ulogu "{name}"?\n\nProvjerite da uloga ne posjeduje objekte baze. Ova se radnja ne može poništiti.',
  "Delete role": "Izbriši ulogu",
  "Delete selected": "Izbriši odabrano",
  "Delete {count} selected rows?\n\nThis action cannot be undone.":
    "Izbrisati odabrane retke: {count}?\n\nOva se radnja ne može poništiti.",
  "Disable login": "Onemogući prijavu",
  "Disabling RLS removes row-level policy enforcement for this table. Continue?":
    "Isključivanjem RLS-a zaustavlja se primjena pravila redaka za ovu tablicu. Želite li nastaviti?",
  "Double click to edit. Leave empty to set NULL.":
    "Dvaput kliknite za uređivanje. Ostavite prazno za postavljanje vrijednosti NULL.",
  "Drop table {table}?\n\nAll rows and the table definition will be deleted permanently.":
    "Ukloniti tablicu {table}?\n\nSvi retci i definicija tablice bit će trajno izbrisani.",
  "Drop table": "Ukloni tablicu",
  "Edit column": "Uredi stupac",
  "Edit policy": "Uredi pravilo",
  Edit: "Uredi",
  "Enable RLS": "Uključi RLS",
  "Enable RLS in the SQL Editor:": "Uključite RLS u SQL uređivaču:",
  "Enable login": "Omogući prijavu",
  "Enable row-level security": "Uključi sigurnost na razini redaka",
  "Enabling RLS changes which rows database roles can access. Continue?":
    "Uključivanjem RLS-a mijenja se pristup redcima za uloge baze. Želite li nastaviti?",
  "Enter a table name.": "Unesite naziv tablice.",
  "Every column needs a name and a type.": "Svaki stupac mora imati naziv i vrstu.",
  "Executed queries will appear here and stay in this browser.":
    "Izvršeni upiti prikazat će se ovdje i ostati pohranjeni u ovom pregledniku.",
  "Export rows as CSV": "Izvezi retke u CSV",
  Export: "Izvoz",
  "Failed to load databases.": "Neuspjelo učitavanje baza podataka.",
  "Failed to load table data.": "Neuspjelo učitavanje podataka tablice.",
  "Failed to load tables.": "Neuspjelo učitavanje tablica.",
  Filters: "Filtri",
  "Find a table...": "Pronađi tablicu...",
  "Force RLS also applies policies to the table owner. Misconfigured policies can block the application. Continue?":
    "Prisilni RLS primjenjuje pravila i na vlasnika tablice. Pogrešno postavljena pravila mogu blokirati aplikaciju. Želite li nastaviti?",
  "Force RLS will also be disabled.": "Prisilni RLS također će biti isključen.",
  "Force row-level security": "Prisili sigurnost na razini redaka",
  "Foreign key": "Strani ključ",
  "Full access, bypasses every permission check.": "Potpuni pristup; zaobilazi sve provjere dopuštenja.",
  "Full administrative access": "Potpuni administratorski pristup",
  Generation: "Generiranje",
  "Group / service roles": "Grupne / servisne uloge",
  "Group role": "Grupna uloga",
  "Hardening flags are read-only here. Change them in":
    "Oznake očvršćivanja ovdje su samo za čitanje. Promijenite ih u",
  "Identity/generated columns can only be renamed here.":
    "Stupci identity/generated ovdje se mogu samo preimenovati.",
  "Including system roles": "Uključujući sistemske uloge",
  "Index name": "Naziv indeksa",
  Indexes: "Indeksi",
  "Insert row": "Umetni redak",
  Insert: "Umetni",
  "Inserting...": "Umetanje...",
  "Leave a field blank to use its default value. Type":
    "Ostavite polje praznim za korištenje zadane vrijednosti. Upišite",
  "Loading columns...": "Učitavanje stupaca...",
  "Loading policies...": "Učitavanje pravila...",
  "Loading rows...": "Učitavanje redaka...",
  "Loading security information...": "Učitavanje sigurnosnih podataka...",
  "Local columns": "Lokalni stupci",
  "Login role": "Uloga za prijavu",
  "Login roles": "Uloge za prijavu",
  "Manage PostgreSQL login roles and their privileges.":
    "Upravljajte PostgreSQL ulogama za prijavu i njihovim ovlastima.",
  "Manage primary keys, uniqueness, checks, and foreign keys.":
    "Upravljajte primarnim ključevima, jedinstvenošću, provjerama i stranim ključevima.",
  "Member of": "Član uloge",
  Method: "Metoda",
  "NULL / value": "NULL / vrijednost",
  "New column": "Novi stupac",
  "New policy": "Novo pravilo",
  "New table in": "Nova tablica u",
  "New table": "Nova tablica",
  New: "Novo",
  "No columns found.": "Nisu pronađeni stupci.",
  "No constraints found.": "Nisu pronađena ograničenja.",
  "No data": "Nema podataka",
  "No filters added.": "Nisu dodani filtri.",
  "No indexes found.": "Nisu pronađeni indeksi.",
  "No login": "Bez prijave",
  "No policies are defined for this table.": "Za ovu tablicu nisu definirana pravila.",
  "No privileges": "Nema ovlasti",
  "No query history": "Nema povijesti upita",
  "Write SQL above and press Run. Use the help button for SQL recipes.":
    "Napišite SQL iznad i pritisnite Pokreni. Za SQL primjere upotrijebite gumb za pomoć.",
  "No role matches your search.": "Nijedna uloga ne odgovara pretraživanju.",
  "No roles available.": "Nema dostupnih uloga.",
  "No roles found": "Nisu pronađene uloge",
  "No rows found.": "Nisu pronađeni retci.",
  "No tables found": "Nisu pronađene tablice",
  "Nullable": "Može biti NULL",
  "On delete": "Pri brisanju",
  "On update": "Pri ažuriranju",
  "Open SQL recipes": "Otvori SQL primjere",
  "PUBLIC (all roles)": "PUBLIC (sve uloge)",
  'Password updated for "{name}".': 'Lozinka za ulogu "{name}" je ažurirana.',
  "Permissive (OR)": "Dopuštajuće (OR)",
  Plain: "Nešifrirano",
  "Policies are stored but are not enforced until RLS is enabled.":
    "Pravila su pohranjena, ali se ne primjenjuju dok se ne uključi RLS.",
  "Policy expressions are PostgreSQL boolean expressions.":
    "Izrazi pravila su Booleovi izrazi PostgreSQL-a.",
  "Policy mode": "Način pravila",
  "Policy name": "Naziv pravila",
  "PostgreSQL Manager": "PostgreSQL Manager",
  "Primary key": "Primarni ključ",
  "Public read-only": "Javno, samo za čitanje",
  "Query executed in {time} ms · {rows} rows affected/returned":
    "Upit izvršen za {time} ms · obuhvaćeno/vraćeno redaka: {rows}",
  "Query history": "Povijest upita",
  "RLS & Policies": "RLS i pravila",
  "RLS disabled": "RLS isključen",
  "RLS enabled": "RLS uključen",
  "RLS is enabled but no policies exist. Normal roles cannot access any rows.":
    "RLS je uključen, ali nema pravila. Uobičajene uloge ne mogu pristupiti nijednom retku.",
  "Read-only: table has no primary key": "Samo za čitanje: tablica nema primarni ključ",
  "Referenced columns (comma-separated, same order)": "Referencirani stupci (odvojeni zarezima, istim redoslijedom)",
  "Referenced schema": "Referencirana shema",
  "Referenced table": "Referencirana tablica",
  "Refresh RLS settings": "Osvježi postavke RLS-a",
  "Refresh data": "Osvježi podatke",
  "Refresh table structure": "Osvježi strukturu tablice",
  "Refresh tables": "Osvježi tablice",
  'Remove column "{name}"?': 'Ukloniti stupac "{name}"?',
  "Remove column {name}": "Ukloni stupac {name}",
  "Remove column": "Ukloni stupac",
  "Remove constraint {name}": "Ukloni ograničenje {name}",
  'Remove index "{name}"?': 'Ukloniti indeks "{name}"?',
  "Remove index {name}": "Ukloni indeks {name}",
  "Remove index": "Ukloni indeks",
  "Remove its constraint instead": "Umjesto toga uklonite njegovo ograničenje",
  'Remove {kind} constraint "{name}"? This does not use CASCADE.':
    'Ukloniti ograničenje {kind} "{name}"? Ova radnja ne koristi CASCADE.',
  Reset: "Poništi",
  "Restrict rows according to the policies below.":
    "Ograničite retke prema pravilima u nastavku.",
  "Restrictive (AND)": "Ograničavajuće (AND)",
  "Role \"{name}\" can {status} log in.": 'Uloga "{name}" može se {status} prijaviti.',
  "Role name": "Naziv uloge",
  'Role "{name}" can no longer log in.': 'Uloga "{name}" više se ne može prijaviti.',
  'Role "{name}" can now log in.': 'Uloga "{name}" sada se može prijaviti.',
  "Row Level Security": "Sigurnost na razini redaka",
  "Rows owned by current database role": "Retci u vlasništvu trenutačne uloge baze",
  "Rules unavailable": "Pravila nisu dostupna",
  "Run selection": "Pokreni odabir",
  "Run SQL": "Pokreni SQL",
  "SQL execution failed.": "Izvršavanje SQL-a nije uspjelo.",
  "SQL output panels": "Ploče SQL izlaza",
  "SQL query editor": "SQL uređivač upita",
  "SQL recipes": "SQL primjeri",
  "SQL runs with the connected PostgreSQL role's permissions. CREATE, ALTER, DROP and data changes are executed directly.":
    "SQL se izvršava s ovlastima povezane PostgreSQL uloge. CREATE, ALTER, DROP i promjene podataka izvršavaju se izravno.",
  "SQL workspace": "SQL radni prostor",
  "Save policy": "Spremi pravilo",
  "Saving...": "Spremanje...",
  "Search roles...": "Pretraži uloge...",
  "Search rows...": "Pretraži retke...",
  "Select a saved query to load it back into the editor.":
    "Odaberite spremljeni upit da biste ga ponovno učitali u uređivač.",
  "Select a table to explore its data.": "Odaberite tablicu za pregled njezinih podataka.",
  "Select a table to manage its structure and row-level security.":
    "Odaberite tablicu za upravljanje njezinom strukturom i sigurnošću na razini redaka.",
  "Select a table": "Odaberite tablicu",
  "Select statements to run only that section": "Označite naredbe za pokretanje samo tog odjeljka",
  "Selected SQL will run": "Izvršit će se odabrani SQL",
  "Server version": "Verzija poslužitelja",
  Sort: "Sortiraj",
  "Start from a template": "Započni s predloškom",
  "Stop forcing RLS for the table owner?": "Prekinuti prisilnu primjenu RLS-a na vlasnika tablice?",
  Structure: "Struktura",
  "Superuser": "Superkorisnik",
  "System, superuser and current roles are protected":
    "Sistemske uloge, superkorisnici i trenutačna uloga zaštićeni su",
  "Table name": "Naziv tablice",
  "Tables...": "Tablice...",
  "Templates only prefill fields; save the policy after reviewing its expressions. Empty expressions deny access by default.":
    "Predlošci samo unaprijed popunjavaju polja; pregledajte izraze prije spremanja pravila. Prazni izrazi prema zadanim postavkama uskraćuju pristup.",
  "The dashboard role": "Uloga nadzorne ploče",
  "The new password is sent directly to PostgreSQL and is never stored by the dashboard.":
    "Nova lozinka šalje se izravno PostgreSQL-u i nadzorna ploča je nikad ne pohranjuje.",
  "The server returned an invalid policies list.":
    "Poslužitelj je vratio nevaljan popis pravila.",
  "This can affect query performance.": "To može utjecati na brzinu upita.",
  "This column is identity/generated; PostgreSQL may reject removal if other objects depend on it.":
    "Ovaj je stupac identity/generated; PostgreSQL može odbiti uklanjanje ako o njemu ovise drugi objekti.",
  "This does not use CASCADE, so PostgreSQL will reject the change if dependent objects exist.":
    "Ova radnja ne koristi CASCADE pa će PostgreSQL odbiti promjenu ako postoje ovisni objekti.",
  "This table has no policies. Enabling RLS will deny access to rows for roles that do not bypass RLS. Continue?":
    "Ova tablica nema pravila. Uključivanjem RLS-a ulogama koje ga ne zaobilaze uskratit će se pristup redcima. Želite li nastaviti?",
  "This table has no primary key, so cells cannot be edited.":
    "Ova tablica nema primarni ključ pa nije moguće uređivati ćelije.",
  "This table has no primary key, so rows cannot be deleted.":
    "Ova tablica nema primarni ključ pa nije moguće brisati retke.",
  "This table has no primary key. Add one to edit, insert or delete rows safely.":
    "Ova tablica nema primarni ključ. Dodajte ga kako biste sigurno uređivali, umetali ili brisali retke.",
  "This table has no primary key. Cells, rows and selection are read-only here because updates and deletes cannot be matched safely. Add a primary key in the SQL Editor to enable editing.":
    "Ova tablica nema primarni ključ. Ćelije, retci i odabir ovdje su samo za čitanje jer nije moguće sigurno povezati ažuriranja i brisanja. Dodajte primarni ključ u SQL uređivaču da biste omogućili uređivanje.",
  To: "Za",
  "Total roles": "Ukupno uloga",
  "Unique index": "Jedinstveni indeks",
  Unique: "Jedinstveno",
  Unlimited: "Neograničeno",
  "Update password": "Ažuriraj lozinku",
  "Use -1 for unlimited connections.": "Upotrijebite -1 za neograničen broj veza.",
  "Use Ctrl/Cmd to select multiple roles.": "Pritisnite Ctrl/Cmd za odabir više uloga.",
  Value: "Vrijednost",
  "and reload the server.": "i ponovno učitajte poslužitelj.",
  constraint: "ograničenje",
  expression: "izraz",
  generated: "generirano",
  identity: "identity",
  "in both expressions to your ownership column.": "u oba izraza nazivom stupca vlasnika.",
  "is not a superuser. Some actions may be rejected by PostgreSQL.":
    "nije superkorisnik. PostgreSQL može odbiti neke radnje.",
  nullable: "može biti NULL",
  "to insert an explicit NULL value.": "za izričito umetanje vrijednosti NULL.",
  "valid until": "vrijedi do",
  you: "vi",
  "{count} installed in {database}": "{count} instalirano u bazi {database}",
  "{count} non-system roles": "Nesistemskih uloga: {count}",
  "{count} rows affected": "Zahvaćeno redaka: {count}",
  "{count} rows selected": "Odabrano redaka: {count}",
  "{count} rows shown": "Prikazano redaka: {count}",
  "{count} rows": "Broj redaka: {count}",
  "{count} shown · connected as {user}": "Prikazano: {count} · povezano kao {user}",
  "{count} total rows · Page {page} of {pages}": "Ukupan broj redaka: {count} · stranica {page} od {pages}",
  "{count} without row-level security": "Bez sigurnosti na razini redaka: {count}",
  "{count} {policies}": "{count} {policies}",
  "{database} · {characters} characters · {lines} lines": "{database} · znakova: {characters} · redaka: {lines}",
  "{enabled} of {total} tables have RLS enabled": "RLS je uključen na {enabled} od {total} tablica",
  "{rows} rows · {time} ms": "Redaka: {rows} · {time} ms",
  "{table} · PostgreSQL row-level access policies": "{table} · PostgreSQL pravila pristupa na razini redaka",
  "{table} · {count} rows": "{table} · broj redaka: {count}",
  "{used} of {max} used": "Iskorišteno: {used} od {max}",
  "· Cmd/Ctrl + Enter": "· Cmd/Ctrl + Enter",
  "idle in transaction (aborted)": "neaktivno u prekinutoj transakciji",
  permissive: "dopuštajuće",
  restrictive: "ograničavajuće",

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
  "endpoint": "krajnja točka",
  "endpoints": "krajnjih točaka",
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

  // Security guidance and persistent status
  "Database security needs attention": "Sigurnost baze zahtijeva pažnju",
  "Security checks could not be verified.": "Nije moguće provjeriti sigurnosne postavke.",
  "{count} security checks need attention.": "Potrebno je riješiti još sigurnosnih provjera: {count}.",
  "Review security steps": "Pregledaj sigurnosne korake",
  "Security guide": "Sigurnosni vodič",
  "Security checklist": "Sigurnosni kontrolni popis",
  "{count} automated checks need attention. This warning stays visible until they pass.":
    "Potrebno je riješiti automatske provjere: {count}. Ovo upozorenje ostaje prikazano dok ne prođu.",
  "All automated checks pass. Review the infrastructure guidance before exposing this server.":
    "Sve automatske provjere prolaze. Pregledajte upute za infrastrukturu prije javnog izlaganja poslužitelja.",
  "Checks passed": "Provjere su prošle",
  Passed: "Prošlo",
  "Encrypt the PostgreSQL connection": "Šifrirajte PostgreSQL vezu",
  "Configure PostgreSQL TLS certificates and connect using SSL. Encryption alone does not verify a certificate unless the client trusts its issuer.":
    "Postavite TLS certifikate PostgreSQL-a i povežite se SSL-om. Samo šifriranje ne provjerava certifikat ako klijent ne vjeruje njegovu izdavatelju.",
  "Use SCRAM password encryption": "Koristite SCRAM šifriranje lozinki",
  "Set password_encryption to scram-sha-256 in postgresql.conf, reload PostgreSQL, and reset existing role passwords.":
    "U postgresql.conf postavite password_encryption na scram-sha-256, ponovno učitajte PostgreSQL i promijenite postojeće lozinke uloga.",
  "Use a least-privileged dashboard role": "Koristite ulogu nadzorne ploče s najmanjim ovlastima",
  "Create a dedicated login role with only the permissions the dashboard needs; avoid superuser, CREATEDB, CREATEROLE and BYPASSRLS.":
    "Stvorite posebnu prijavnu ulogu samo s ovlastima potrebnima nadzornoj ploči; izbjegavajte superuser, CREATEDB, CREATEROLE i BYPASSRLS.",
  "Review pg_hba.conf authentication": "Pregledajte autentifikaciju u pg_hba.conf",
  "Remove trust and legacy md5 rules, prefer scram-sha-256, restrict client addresses, then reload PostgreSQL.":
    "Uklonite pravila trust i zastarjela md5 pravila, prednost dajte scram-sha-256, ograničite adrese klijenata i ponovno učitajte PostgreSQL.",
  "Protect application tables with RLS": "Zaštitite aplikacijske tablice RLS-om",
  "Enable RLS and write least-privilege policies for each exposed table. Test access as the application role, not as a superuser.":
    "Uključite RLS i definirajte pravila s najmanjim ovlastima za svaku izloženu tablicu. Testirajte pristup kao aplikacijska uloga, a ne kao superuser.",
  "Restrict browser API origins": "Ograničite izvore pregledničkog API-ja",
  "Browser API origin": "Izvor pregledničkog API-ja",
  "Set CORS_ORIGIN in the dashboard server's .env.local to the exact HTTPS origin of your app; do not use * in production.":
    "U .env.local datoteci poslužitelja nadzorne ploče postavite CORS_ORIGIN na točan HTTPS izvor aplikacije; u produkciji nemojte koristiti *.",
  "These checks are a baseline, not a guarantee. Review network exposure, storage encryption, backup isolation and policy behavior yourself.":
    "Ove provjere predstavljaju osnovu, a ne jamstvo sigurnosti. Sami provjerite mrežnu izloženost, šifriranje pohrane, odvojenost sigurnosnih kopija i ponašanje pravila.",
  "How to secure the database": "Kako zaštititi bazu podataka",
  "The dashboard checks settings it can inspect. Infrastructure and policy correctness still need an administrator's review.":
    "Nadzorna ploča provjerava postavke koje može pregledati. Administrator i dalje mora provjeriti infrastrukturu i ispravnost pravila.",
  "Network and encryption": "Mreža i šifriranje",
  "Keep PostgreSQL on a private network, allow connections only from trusted application hosts, use TLS with a trusted certificate, and encrypt the host or volume that stores database files.":
    "Držite PostgreSQL u privatnoj mreži, dopustite veze samo s pouzdanih poslužitelja aplikacije, koristite TLS s pouzdanim certifikatom i šifrirajte poslužitelj ili volumen s datotekama baze.",
  "Accounts and authentication": "Računi i autentifikacija",
  "Use SCRAM-SHA-256, remove trust rules, rotate credentials, and connect the dashboard using a dedicated role rather than postgres. Store secrets only on the server in .env.local; never commit them or put them in browser code.":
    "Koristite SCRAM-SHA-256, uklonite pravila trust, redovito mijenjajte vjerodajnice i povežite nadzornu ploču posebnom ulogom umjesto ulogom postgres. Tajne pohranjujte samo na poslužitelju u .env.local datoteci; nemojte ih uvrstiti u Git ni kod preglednika.",
  "Tables and policies": "Tablice i pravila",
  "Enable RLS on tables exposed to users, create policies that grant only the required operations, and test them using a non-superuser role. Superusers and BYPASSRLS roles ignore row-level policies.":
    "Uključite RLS na tablicama dostupnima korisnicima, definirajte pravila koja dopuštaju samo potrebne radnje i testirajte ih ulogom koja nije superuser. Uloge superuser i BYPASSRLS zaobilaze pravila RLS-a.",
  "Monitoring and maintenance": "Nadzor i održavanje",
  "Keep PostgreSQL and the operating system updated, enable useful connection/disconnection logging, monitor access, and periodically review roles, grants, extensions and failed logins.":
    "Redovito ažurirajte PostgreSQL i operacijski sustav, uključite korisno bilježenje veza i prekida veza, nadzirite pristup i povremeno pregledajte uloge, prava, ekstenzije i neuspjele prijave.",
  "RLS being enabled does not prove a policy is correct. The dashboard cannot verify your firewall, TLS certificate trust, disk encryption or whether an off-site backup can be restored.":
    "Uključen RLS ne jamči da su pravila ispravna. Nadzorna ploča ne može provjeriti vatrozid, pouzdanost TLS certifikata, šifriranje diska ni može li se vratiti udaljena sigurnosna kopija.",

  // Authentication setup
  "Where and how to configure": "Gdje i kako konfigurirati",
  "Set these values on the machine or container that runs the dashboard application. They do not belong in PostgreSQL's postgresql.conf or in browser code.":
    "Postavite ove vrijednosti na računalu ili u spremniku u kojem radi aplikacija nadzorne ploče. Ne pripadaju u PostgreSQL postgresql.conf ni u kod preglednika.",
  "For a local checkout, put them in": "Za lokalnu kopiju projekta unesite ih u",
  "in the project root, then restart the Next.js server.":
    "u korijenskoj mapi projekta, a zatim ponovno pokrenite Next.js poslužitelj.",
  "For Docker or a hosting provider, use that runtime's environment-variable or secret settings instead.":
    "Za Docker ili pružatelja hostinga koristite njegove postavke varijabli okruženja ili tajni.",
  "Enable public registration only when ready with": "Javnu registraciju uključite tek kada budete spremni postavljanjem",
  "Configure the Auth API": "Konfigurirajte Auth API",
  "Set these values where the PostgreSQL Manager Next.js process runs, not on the user's device.":
    "Postavite ove vrijednosti ondje gdje se izvršava PostgreSQL Manager Next.js, a ne na uređaju korisnika.",
  "1. Prepare a separate Auth database role": "1. Pripremite zasebnu Auth ulogu baze",
  "Apply the Auth schema using the connected administrator session, create a login role with a strong unique password, then apply the Runtime database grants shown on this page. Do not use the postgres superuser for AUTH_DATABASE_URL.":
    "Primijenite Auth shemu povezanom administratorskom sesijom, stvorite prijavnu ulogu sa snažnom jedinstvenom lozinkom i primijenite prikazanu dodjelu runtime prava. Za AUTH_DATABASE_URL nemojte koristiti postgres superuser.",
  "2. Add environment variables to the application runtime": "2. Dodajte varijable okruženja aplikaciji",
  "For local development, create .env.local beside package.json in the project root. If the app runs in Docker, configure these variables for the app container; localhost inside that container is not the PostgreSQL container.":
    "Za lokalni razvoj stvorite .env.local pokraj package.json u korijenskoj mapi projekta. Ako aplikacija radi u Dockeru, postavite varijable u spremniku aplikacije; localhost unutar tog spremnika nije PostgreSQL spremnik.",
  "On a shared Docker network, use the PostgreSQL service/container DNS name as database-host. Generate a secret with Node.js:":
    "Na zajedničkoj Docker mreži kao database-host koristite DNS naziv PostgreSQL usluge/spremnika. Generirajte tajnu pomoću Node.js:",
  "3. Restart and verify": "3. Ponovno pokrenite i provjerite",
  "Save .env.local and restart or redeploy the dashboard process; environment changes are not picked up by a running server. Return here and refresh: database configured, secret configured, database connection and SQL schema should all show Ready.":
    "Spremite .env.local i ponovno pokrenite ili ponovno postavite nadzornu ploču; pokrenuti poslužitelj ne preuzima promjene okruženja. Vratite se ovamo i osvježite: postavljena baza, tajna, veza i SQL shema trebale bi prikazivati status Spremno.",
  "Keep AUTH_ALLOW_SIGNUPS=false until public registration is intended. Set CORS_ORIGIN to the exact HTTPS browser-app origin; CORS is not an authentication mechanism.":
    "Ostavite AUTH_ALLOW_SIGNUPS=false dok ne odlučite omogućiti javnu registraciju. CORS_ORIGIN postavite na točan HTTPS izvor pregledničke aplikacije; CORS nije mehanizam autentifikacije.",
  "Never commit .env.local, real database URLs or secret values. If credentials are exposed, rotate them immediately.":
    "Nikad nemojte uvrstiti .env.local, stvarne URL-ove baze ni tajne vrijednosti u Git. Ako su vjerodajnice izložene, odmah ih promijenite.",

  // Backup setup
  "Backup guide": "Vodič za sigurnosne kopije",
  "No database backup is stored yet.": "Još nije pohranjena sigurnosna kopija baze.",
  "Create your first backup, keep an encrypted copy away from this server, and test a restore.":
    "Stvorite prvu kopiju, pohranite šifriranu kopiju izvan ovog poslužitelja i isprobajte vraćanje.",
  "How to set it up": "Kako postaviti",
  "How to configure database backups": "Kako konfigurirati sigurnosne kopije baze",
  "The backup runs on the machine hosting this dashboard, not inside PostgreSQL.":
    "Sigurnosna kopija izrađuje se na računalu s nadzornom pločom, a ne unutar PostgreSQL-a.",
  "1. Install PostgreSQL client tools": "1. Instalirajte PostgreSQL klijentske alate",
  "Install pg_dump and psql on the dashboard server. Use a client version that supports the PostgreSQL server version.":
    "Instalirajte pg_dump i psql na poslužitelj nadzorne ploče. Verzija klijenta mora podržavati verziju PostgreSQL poslužitelja.",
  "2. Configure custom executable paths if needed": "2. Po potrebi postavite prilagođene putanje",
  "Create or edit .env.local in the dashboard project root, add absolute paths, then restart the dashboard process.":
    "Stvorite ili uredite .env.local u korijenskoj mapi projekta, dodajte apsolutne putanje i ponovno pokrenite nadzornu ploču.",
  "3. Create and verify a backup": "3. Stvorite i provjerite sigurnosnu kopiju",
  "Choose a database and select Create backup. Download or copy the generated SQL file, restore it into a separate test database, and verify that the application can read the restored data.":
    "Odaberite bazu i kliknite Stvori sigurnosnu kopiju. Preuzmite ili kopirajte generiranu SQL datoteku, vratite je u zasebnu probnu bazu i provjerite može li aplikacija čitati vraćene podatke.",
  "4. Protect backup copies": "4. Zaštitite sigurnosne kopije",
  "Backups are plain SQL files on local disk. Encrypt them, restrict file permissions, copy them to separate off-site storage, define retention, and schedule recurring backups with your operating system or hosting provider.":
    "Sigurnosne kopije obične su SQL datoteke na lokalnom disku. Šifrirajte ih, ograničite dozvole datoteka, kopirajte ih u zasebnu udaljenu pohranu, odredite rok čuvanja i zakažite redovite kopije putem operacijskog sustava ili pružatelja hostinga.",
  "A file on the same server is not disaster protection. Do not put database passwords in backup files or commit backups to Git.":
    "Datoteka na istom poslužitelju ne štiti od kvara. Nemojte stavljati lozinke baze u kopije ni uvrštavati sigurnosne kopije u Git.",

  // Runtime monitoring and logs
  "System resources": "Sistemski resursi",
  "Live usage of the dashboard process and the host running it.":
    "Trenutačna potrošnja procesa nadzorne ploče i računala na kojem radi.",
  "Dashboard CPU": "CPU nadzorne ploče",
  "of {count} host CPU cores": "od {count} jezgri CPU-a računala",
  "Dashboard RAM": "RAM nadzorne ploče",
  "Heap: {used} / {total}": "Heap: {used} / {total}",
  "Host RAM": "RAM računala",
  "Free of {total}": "Slobodno od ukupno {total}",
  "Operating system": "Operacijski sustav",
  "Node.js {version} · {arch}": "Node.js {version} · {arch}",
  "Dashboard runtime information": "Informacije o okruženju nadzorne ploče",
  "Host uptime: {time}": "Vrijeme rada računala: {time}",
  "Application process memory": "Memorija procesa aplikacije",
  "Available system memory": "Dostupna sistemska memorija",
  "These metrics describe the dashboard's Node.js process and its host, not the PostgreSQL process. For a database on another host or container, use monitoring on that machine.":
    "Ove metrike opisuju Node.js proces nadzorne ploče i njegovo računalo, a ne PostgreSQL proces. Za bazu na drugom računalu ili spremniku koristite nadzor na tom sustavu.",
  "Log setup guide": "Vodič za zapisnike",
  "Application events are kept in memory (up to 200 entries). Database activity below is live, not a historical PostgreSQL log. Use the guide to configure PostgreSQL's own log files.":
    "Događaji aplikacije čuvaju se u memoriji (do 200 zapisa). Aktivnost baze u nastavku trenutačna je, a ne povijesni PostgreSQL zapisnik. Pomoću vodiča konfigurirajte zapisnike samog PostgreSQL-a.",
  "Server and database diagnostics": "Dijagnostika poslužitelja i baze",
  "PostgreSQL statistics collected since {time}.": "PostgreSQL statistika prikupljena od {time}.",
  "Current PostgreSQL counters and dashboard process resource usage.":
    "Trenutačni PostgreSQL brojači i potrošnja resursa procesa nadzorne ploče.",
  "Shared buffer hit rate": "Stopa pogodaka u dijeljenom međuspremniku",
  "Higher is generally better; workload dependent.": "Viša je uglavnom bolja, ovisno o opterećenju.",
  "Temporary data written": "Zapisani privremeni podaci",
  "Disk writes from temporary query files.": "Zapisi na disk iz privremenih datoteka upita.",
  "Dashboard process CPU": "CPU procesa nadzorne ploče",
  "Dashboard process RAM": "RAM procesa nadzorne ploče",
  "Heap used: {size}": "Iskorišteni heap: {size}",
  "Host available RAM": "Dostupan RAM računala",
  "of {size} total": "od ukupno {size}",
  "Database deadlocks": "Zastoji baze",
  "Since PostgreSQL statistics were last reset.": "Od zadnjeg resetiranja PostgreSQL statistike.",
  "PostgreSQL version": "Verzija PostgreSQL-a",
  "Started {time}": "Pokrenut {time}",
  "CPU and RAM here describe the Node.js dashboard process and its host, not the PostgreSQL server.":
    "CPU i RAM ovdje opisuju Node.js proces nadzorne ploče i njegovo računalo, a ne PostgreSQL poslužitelj.",
  "PostgreSQL log setup": "Postavljanje PostgreSQL zapisnika",
  "Database server logs are separate from the dashboard's in-memory application events.":
    "Zapisnici poslužitelja baze odvojeni su od događaja aplikacije koji se čuvaju u memoriji nadzorne ploče.",
  "On the PostgreSQL server, configure postgresql.conf (or the managed-service logging settings), then reload or restart PostgreSQL as required by the setting.":
    "Na PostgreSQL poslužitelju konfigurirajte postgresql.conf (ili postavke zapisivanja upravljane usluge), a zatim ponovno učitajte ili pokrenite PostgreSQL, ovisno o postavci.",
  "Find the active log directory with SHOW log_directory; and SHOW log_filename;. The dashboard does not read server log files; use the host's journal, container logs or your managed PostgreSQL provider's log viewer.":
    "Aktivnu mapu zapisnika pronađite naredbama SHOW log_directory; i SHOW log_filename;. Nadzorna ploča ne čita datoteke poslužiteljskih zapisnika; koristite sistemski dnevnik računala, zapisnike spremnika ili preglednik zapisnika pružatelja PostgreSQL usluge.",
  "Avoid log_statement = 'all' on production unless necessary: SQL logs can contain personal data, secrets and large amounts of traffic. Restrict log-file permissions and retention.":
    "U produkciji izbjegavajte log_statement = 'all' osim ako je nužno: SQL zapisnici mogu sadržavati osobne podatke, tajne i velik promet. Ograničite dozvole i rok čuvanja datoteka.",

  // API explorer and SQL terminal
  "Choose your app platform": "Odaberite platformu aplikacije",
  Flutter: "Flutter",
  "Dart + http. Keep the token in platform-secure storage.":
    "Dart + http. Čuvajte token u sigurnoj pohrani platforme.",
  "Working samples for iOS, Android, Flutter, React and plain web.":
    "Primjeri za iOS, Android, Flutter, React i obične web-stranice.",
  "API endpoints": "API krajnje točke",
  "Browse endpoints by feature or search by method, route and description.":
    "Pregledajte krajnje točke po funkciji ili ih pretražite prema metodi, ruti i opisu.",
  "Search endpoints": "Pretraži krajnje točke",
  "No API endpoints match this search.": "Nijedna API krajnja točka ne odgovara pretraživanju.",
  "Finished in {time} ms": "Završeno za {time} ms",
  "Waiting for a query": "Čekanje upita",
  "No command executed": "Nijedna naredba nije izvršena",

  // PostgreSQL setup guide
  "Setup guide": "Vodič za postavljanje",
  "Build your PostgreSQL setup":
    "Postavite vlastito PostgreSQL okruženje",
  "Beginner guide": "Vodič za početnike",
  "Open dashboard": "Otvori nadzornu ploču",
  "New to PostgreSQL? Follow the setup guide.":
    "Prvi put koristite PostgreSQL? Slijedite vodič za postavljanje.",
  "A beginner-friendly walkthrough from a Docker database to the dashboard API, with a safe Cloudflare option.":
    "Vodič za početnike: od PostgreSQL baze u Dockeru do API-ja i nadzorne ploče, uz sigurnu opciju za Cloudflare.",
  "Start with the recommended local setup, then choose whether to keep it private or publish the dashboard through Cloudflare.":
    "Započnite preporučenim lokalnim postavljanjem, a zatim odlučite želite li sve ostaviti privatnim ili objaviti nadzornu ploču putem Cloudflarea.",
  "Recommended path": "Preporučeni način",
  "Docker + local dashboard": "Docker + lokalna nadzorna ploča",
  "Start with PostgreSQL in Docker and run this app locally.":
    "Započnite s PostgreSQL-om u Dockeru i lokalno pokrenite ovu aplikaciju.",
  "Cloudflare Tunnel": "Cloudflare Tunnel",
  "Safely publish only the web dashboard/API.":
    "Sigurno objavite samo web-nadzornu ploču/API.",
  "Advanced Cloudflare Workers": "Napredni Cloudflare Workers",
  "A separate hosting path for a fixed database connection.":
    "Odvojen način hostanja za fiksnu vezu s bazom.",
  "About 20–30 minutes": "Otprilike 20–30 minuta",
  "You need Docker Desktop, Node.js LTS, this project, and a password manager.":
    "Potrebni su Docker Desktop, Node.js LTS, ovaj projekt i upravitelj lozinki.",
  "How the pieces fit together": "Kako su dijelovi povezani",
  "The dashboard includes its own protected API. Your browser talks to the dashboard; only the Node.js server connects to PostgreSQL.":
    "Nadzorna ploča ima vlastiti zaštićeni API. Preglednik komunicira s nadzornom pločom, a samo Node.js poslužitelj spaja se na PostgreSQL.",
  "Keep port 5432 private. Cloudflare should publish the dashboard/API, not the database port.":
    "Port 5432 ostavite privatnim. Putem Cloudflarea objavite nadzornu ploču/API, a ne port baze.",
  "Guide contents": "Sadržaj vodiča",
  "1. Prepare": "1. Priprema",
  "2. Start PostgreSQL in Docker": "2. Pokrenite PostgreSQL u Dockeru",
  "3. Start the dashboard and API": "3. Pokrenite nadzornu ploču i API",
  "4. Connect and test": "4. Povežite se i testirajte",
  "5. Publish safely with Tunnel": "5. Sigurno objavite putem Tunnela",
  "6. Workers and Hyperdrive": "6. Workers i Hyperdrive",
  "7. Verify and troubleshoot": "7. Provjerite i riješite probleme",
  "Step {number}": "Korak {number}",
  "Before you begin": "Prije početka",
  "Install Docker Desktop and make sure it is running.":
    "Instalirajte Docker Desktop i provjerite da je pokrenut.",
  "Install a supported Node.js LTS release and Git.":
    "Instalirajte podržano LTS izdanje Node.js-a i Git.",
  "Open this repository in a terminal. Do not put real passwords in screenshots, Git, or chat.":
    "Otvorite ovaj repozitorij u terminalu. Stvarne lozinke nemojte spremati u slike, Git ni razgovore.",
  "Create a Docker Compose file": "Napravite Docker Compose datoteku",
  "Create compose.yaml in the project root and paste this local-development configuration. It binds PostgreSQL to this computer only and stores data in a named volume.":
    "U korijenu projekta napravite compose.yaml i zalijepite ovu konfiguraciju za lokalni razvoj. PostgreSQL je dostupan samo na ovom računalu, a podatke čuva u imenovanom volumenu.",
  "Create a .env file beside compose.yaml. Docker Compose reads this file for the password substitution. Keep it private; .env files are ignored by this project's Git configuration.":
    "Pokraj compose.yaml napravite datoteku .env. Docker Compose iz nje čita lozinku. Čuvajte je privatno; Git konfiguracija ovog projekta zanemaruje .env datoteke.",
  "The Compose .env file and the dashboard's .env.local file are separate files with different purposes.":
    "Compose datoteka .env i datoteka nadzorne ploče .env.local odvojene su datoteke s različitim namjenama.",
  "Generate a random password": "Generirajte nasumičnu lozinku",
  "Replace the placeholder with the generated value.":
    "Zamijenite oglednu vrijednost generiranom lozinkom.",
  "Start and check the database": "Pokrenite i provjerite bazu",
  "PostgreSQL is ready when pg_isready reports accepting connections.":
    "PostgreSQL je spreman kada pg_isready javi da prihvaća veze.",
  "This Docker image creates its initial role with administrator privileges. That is acceptable for an isolated local exercise, but do not expose this port or reuse that role for a public application.":
    "Ova Docker slika početnu ulogu stvara s administratorskim ovlastima. To je prihvatljivo za izolirani lokalni pokus, ali nemojte izlagati ovaj port niti tu ulogu koristiti za javnu aplikaciju.",
  "Start the dashboard API locally": "Lokalno pokrenite API nadzorne ploče",
  "The API is already part of this Next.js application; you do not need to install a separate PostgreSQL REST server for the dashboard.":
    "API je već dio ove Next.js aplikacije; za nadzornu ploču ne morate instalirati zaseban PostgreSQL REST poslužitelj.",
  "Install dependencies and copy the sample settings": "Instalirajte pakete i kopirajte ogledne postavke",
  "Copy .env.example to .env.local, then set the defaults below. These values prefill the sign-in form; they do not automatically connect the dashboard.":
    "Kopirajte .env.example u .env.local i postavite zadane vrijednosti u nastavku. One popunjavaju obrazac za prijavu, ali ne povezuju automatski nadzornu ploču.",
  "Generate a stable session secret and keep it out of Git.":
    "Generirajte trajnu tajnu sesije i nemojte je spremati u Git.",
  "Use a different value from the PostgreSQL password.":
    "Koristite vrijednost različitu od lozinke PostgreSQL-a.",
  "Start the app": "Pokrenite aplikaciju",
  "Open the local address and sign in with the same database credentials you used in the Compose file.":
    "Otvorite lokalnu adresu i prijavite se istim podacima baze koje ste unijeli u Compose datoteku.",
  "Connect the dashboard to PostgreSQL": "Povežite nadzornu ploču s PostgreSQL-om",
  "The dashboard makes the database connection on the server after you sign in; the browser never connects directly to port 5432.":
    "Nadzorna ploča uspostavlja vezu s bazom na poslužitelju nakon prijave; preglednik se nikada ne povezuje izravno na port 5432.",
  "On the sign-in page enter localhost, port 5432, database dashboard, user dashboard_admin, and the password from the private .env file.":
    "Na stranici za prijavu unesite localhost, port 5432, bazu dashboard, korisnika dashboard_admin i lozinku iz privatne .env datoteke.",
  "After login, open SQL Editor and run this read-only test.":
    "Nakon prijave otvorite SQL uređivač i pokrenite ovaj test koji samo čita podatke.",
  "A successful response shows the PostgreSQL version, database name, and connected role.":
    "Uspješan odgovor prikazuje verziju PostgreSQL-a, naziv baze i povezanu ulogu.",
  "Built-in API routes": "Ugrađene API rute",
  "The /api routes use the signed-in dashboard session. Browse /api-docs for endpoints. Do not put a PostgreSQL administrator password or dashboard bearer token in a public browser application.":
    "Rute /api koriste prijavljenu sesiju nadzorne ploče. Krajnje točke pregledajte na stranici /api-docs. Administratorsku lozinku PostgreSQL-a ni token nadzorne ploče nemojte stavljati u javnu aplikaciju preglednika.",
  "The separate application-user Auth API uses AUTH_DATABASE_URL and its own restricted role; it is not the same as the dashboard's PostgreSQL login.":
    "Odvojeni API za autentifikaciju korisnika aplikacije koristi AUTH_DATABASE_URL i vlastitu ograničenu ulogu; to nije ista prijava kao ona za PostgreSQL nadzorne ploče.",
  "Expose the dashboard with Cloudflare Tunnel": "Objavite nadzornu ploču putem Cloudflare Tunnela",
  "This is the recommended Cloudflare option for the current project. The app and Docker database stay on your server; the outbound tunnel publishes only the dashboard over HTTPS.":
    "Ovo je preporučena Cloudflare opcija za trenutačni projekt. Aplikacija i Docker baza ostaju na vašem poslužitelju, a odlazni tunel putem HTTPS-a objavljuje samo nadzornu ploču.",
  "Run the production dashboard on the server": "Pokrenite produkcijsku nadzornu ploču na poslužitelju",
  "Keep PostgreSQL bound to 127.0.0.1:5432. Run the Next.js app on localhost:3001 on the same machine as cloudflared.":
    "PostgreSQL ostavite vezan uz 127.0.0.1:5432. Next.js aplikaciju pokrenite na localhost:3001, na istom računalu kao cloudflared.",
  "Create a named tunnel and hostname": "Napravite imenovani tunel i naziv hosta",
  "In Cloudflare, create a Tunnel, install cloudflared using the command shown for your operating system, then add a Published application route to http://localhost:3001.":
    "U Cloudflareu napravite Tunnel, instalirajte cloudflared naredbom prikazanom za vaš operacijski sustav i dodajte rutu objavljene aplikacije prema http://localhost:3001.",
  "Protect access": "Zaštitite pristup",
  "Put the dashboard hostname behind Cloudflare Access and require an identity check. Keep dashboard login enabled as a second layer.":
    "Stavite naziv hosta nadzorne ploče iza Cloudflare Accessa i zahtijevajte provjeru identiteta. Zadržite prijavu u nadzornu ploču kao dodatni sloj zaštite.",
  "Never publish port 5432 or create a public tunnel route to PostgreSQL. Cloudflare Tunnel is for the web app, not an excuse to expose the database.":
    "Nikada nemojte objaviti port 5432 niti napraviti javnu tunelsku rutu prema PostgreSQL-u. Cloudflare Tunnel služi za web-aplikaciju, a ne za javno izlaganje baze.",
  "Set CORS_ORIGIN only when a separate browser app calls the API from another origin. Use its exact HTTPS origin, never * in production.":
    "CORS_ORIGIN postavite samo ako zasebna aplikacija preglednika poziva API s druge adrese. Unesite točnu HTTPS adresu i u produkciji nikada nemojte koristiti *.",
  "Host the API on Cloudflare Workers (advanced)": "Hostajte API na Cloudflare Workersima (napredno)",
  "Workers + Hyperdrive is a different deployment model, not a switch in the dashboard settings.":
    "Workers + Hyperdrive drugačiji je način objave, a ne prekidač u postavkama nadzorne ploče.",
  "For a new Worker, Hyperdrive provides a PostgreSQL connection string through a Cloudflare binding. The database must be reachable from Cloudflare, or connected privately through Workers VPC.":
    "Za novi Worker Hyperdrive daje PostgreSQL vezu putem Cloudflare povezivanja. Baza mora biti dostupna iz Cloudflarea ili privatno povezana putem Workers VPC-a.",
  "This repository currently creates PostgreSQL pools from the host, user, and password entered at dashboard login. A single Hyperdrive binding targets a configured database, so it is not a drop-in replacement for this multi-connection dashboard.":
    "Ovaj repozitorij trenutačno stvara PostgreSQL veze prema hostu, korisniku i lozinci unesenima pri prijavi u nadzornu ploču. Jedno Hyperdrive povezivanje cilja konfiguriranu bazu, pa nije izravna zamjena za ovu nadzornu ploču s više načina povezivanja.",
  "Use the Tunnel steps above to publish this dashboard today. Choose Workers + Hyperdrive only if you are prepared to adapt and test the database connection layer, deployment adapter, bindings, and private-network access.":
    "Za trenutačnu objavu ove nadzorne ploče slijedite korake za Tunnel. Workers + Hyperdrive odaberite samo ako ste spremni prilagoditi i testirati sloj veze s bazom, adapter za objavu, povezivanja i pristup privatnoj mreži.",
  "The Cloudflare migration command changes project files. Use a clean branch or backup and review every generated change before deployment.":
    "Cloudflare naredba za migraciju mijenja datoteke projekta. Koristite čistu granu ili sigurnosnu kopiju i pregledajte sve generirane promjene prije objave.",
  "Official Cloudflare guides": "Službeni Cloudflare vodiči",
  "Verify the whole connection": "Provjerite cijelu vezu",
  "Test from the database outward, then check the app and API after signing in.":
    "Provjerite vezu počevši od baze, a zatim nakon prijave testirajte aplikaciju i API.",
  "Docker reports the database as healthy.": "Docker prikazuje bazu kao ispravnu.",
  "Dashboard login says Connected and shows PostgreSQL version.":
    "Prijava nadzorne ploče prikazuje Povezano i verziju PostgreSQL-a.",
  "SELECT version() succeeds in SQL Editor.": "SELECT version() uspješno radi u SQL uređivaču.",
  "The API documentation loads after signing in.":
    "Dokumentacija API-ja učitava se nakon prijave.",
  "Backup tools are installed on the machine that runs the dashboard.":
    "Alati za sigurnosne kopije instalirani su na računalu na kojem radi nadzorna ploča.",
  "Common fixes": "Česta rješenja",
  "Use these checks before changing firewall or database exposure.":
    "Prije promjene vatrozida ili izlaganja baze provjerite sljedeće.",
  "Connection refused": "Veza je odbijena",
  "Wait for the database health check. If the dashboard runs in Docker, use the Compose service name (for example postgres), not localhost.":
    "Pričekajte provjeru ispravnosti baze. Ako nadzorna ploča radi u Dockeru, koristite naziv Compose usluge (primjerice postgres), a ne localhost.",
  "Port already in use": "Port je već zauzet",
  "Change the host mapping to 127.0.0.1:5433:5432 and set PGPORT=5433.":
    "Promijenite mapiranje porta u 127.0.0.1:5433:5432 i postavite PGPORT=5433.",
  "Password authentication failed": "Provjera lozinke nije uspjela",
  "Check the private .env value and the login form. Changing POSTGRES_PASSWORD does not change the password in an already initialized database volume.":
    "Provjerite vrijednost u privatnoj .env datoteci i obrazac za prijavu. Promjena POSTGRES_PASSWORD ne mijenja lozinku u već inicijaliziranom volumenu baze.",
  "Do not run docker compose down -v to stop the database; -v deletes its data volume.":
    "Nemojte pokretati docker compose down -v za zaustavljanje baze; opcija -v briše njezin podatkovni volumen.",
  "Docker Compose configuration": "Docker Compose konfiguracija",
  "Private Compose environment file": "Privatna Compose datoteka okruženja",
  "Local dashboard environment": "Lokalno okruženje nadzorne ploče",
  "Generate AUTH_SECRET": "Generirajte AUTH_SECRET",
  "Start PostgreSQL": "Pokrenite PostgreSQL",
  "Check PostgreSQL readiness": "Provjerite spremnost PostgreSQL-a",
  "Start Next.js locally": "Lokalno pokrenite Next.js",
  "Run the read-only SQL check": "Pokrenite SQL provjeru samo za čitanje",
  "Production server command": "Naredba za produkcijski poslužitelj",
  "Cloudflare Tunnel documentation": "Dokumentacija za Cloudflare Tunnel",
  "OpenNext Cloudflare deployment guide": "OpenNext vodič za Cloudflare objavu",
  "Cloudflare Hyperdrive documentation": "Dokumentacija za Cloudflare Hyperdrive",
  "Workers VPC documentation": "Dokumentacija za Workers VPC",
  "Copy the Cloudflare migration command": "Primjer Cloudflare naredbe za migraciju",
  "Image: browser to protected dashboard API to private PostgreSQL database":
    "Slika: preglednik prema zaštićenom API-ju nadzorne ploče i privatnoj PostgreSQL bazi",
  "Image: Docker Compose starts PostgreSQL and keeps its files in a persistent volume":
    "Slika: Docker Compose pokreće PostgreSQL i čuva njegove datoteke u trajnom volumenu",
  "Image: local Node.js API securely connects the dashboard to PostgreSQL":
    "Slika: lokalni Node.js API sigurno povezuje nadzornu ploču s PostgreSQL-om",
  "Image: the dashboard signs in to the Docker database and verifies it with SQL":
    "Slika: nadzorna ploča prijavljuje se u Docker bazu i provjerava je SQL-om",
  "Image: Cloudflare Tunnel publishes the dashboard while PostgreSQL stays private":
    "Slika: Cloudflare Tunnel objavljuje nadzornu ploču dok PostgreSQL ostaje privatan",
  "Image: a Cloudflare Worker reaches a remote PostgreSQL database through Hyperdrive":
    "Slika: Cloudflare Worker pristupa udaljenoj PostgreSQL bazi putem Hyperdrivea",
  "Image: a terminal checks the database connection with SELECT version()":
    "Slika: terminal provjerava vezu s bazom naredbom SELECT version()",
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
