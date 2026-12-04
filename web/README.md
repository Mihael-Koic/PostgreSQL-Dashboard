# PostgreSQL Manager project website

This is a standalone static website for introducing PostgreSQL Manager and
showing its beginner setup guide. It does not run the dashboard, connect to a
database, or require a backend. The dashboard source remains in the repository
root.

## Deploy only this website to Netlify

The repository-root `netlify.toml` sets the base directory to `web` and publishes
only this folder. In Netlify:

1. Import `Mihael-Koic/PostgreSQL-Dashboard` as a new site.
2. Leave the build settings as detected from `netlify.toml`.
3. Deploy. The site is plain HTML, CSS, JavaScript and local SVG files; it has
   no package installation, build step, functions, secrets or database
   configuration.

Netlify checks out the Git repository to build the site, but only the contents
of `web/` are published. The PostgreSQL Manager itself is not built or hosted
by this site.

## Preview locally

From the repository root, serve this folder with any static file server, for
example:

```bash
python3 -m http.server 8080 --directory web
```

Then open `http://localhost:8080`.

The page supports Croatian and English, prefers the visitor's browser
language, and keeps all assets local. The GitHub buttons link to the dashboard
source repository so visitors can download or clone the application.
