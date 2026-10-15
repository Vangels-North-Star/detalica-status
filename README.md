# detalica-status

The public status page for Detalica, checked and published from outside the
production server, so it still answers when that server does not.

Every five minutes a GitHub Actions run, on GitHub's machines, checks each
service in `services.json`, adds the results to the history, and builds a
static site:

| File | For |
|---|---|
| `index.html` | The page in Macedonian |
| `en/index.html` | The page in English |
| `status.json` | The apps: detalica-fe, detalica-admin and detalica-mobile read it for their banner |

Nothing here runs on `46.225.148.58`, and nothing on that server is needed for
the page to load — that is the point of it.

## What is checked

| Service | Address | Counts as working when |
|---|---|---|
| Server | `https://api.detalica.com/health?deep` | `200` and `"healthy": true` (MongoDB and the WebSocket server checked live) |
| Live updates | `wss://api.detalica.com/ws` | the WebSocket server answers the handshake (`401` without a token is an answer) |
| Venue web app | `https://astraioncode.detalica.com/` | `200` |
| Website | `https://www.detalica.com/` | `200` |
| Administration | `https://admin.detalica.com/` | `200` |
| Detalica for Suppliers | — | switched off (`"enabled": false`) until it runs in production |

A service is **slow** when it answered after `slowMs` (4 seconds) or failed
once, and **down** after two failed checks in a row. Two failures open an
automatic incident, worded in Macedonian, English and Albanian, which closes
on the next good check. One failure is often the network between GitHub and
the server, not Detalica, so it does not page anyone.

Days are Skopje days. Uptime is the share of passed checks over the last 90.

## Posting an incident

Edit `incidents.json` on GitHub (the pencil icon) and commit to `main`. The
page and `status.json` are rebuilt within a minute or two, and every app shows
the text in its banner until the incident is resolved or the person dismisses
it.

```json
{
  "incidents": [
    {
      "id": "2026-10-14-fiscal",
      "status": "open",
      "severity": "degraded",
      "services": ["api"],
      "title": {
        "mk": "Фискалното печатење е бавно",
        "en": "Fiscal printing is slow",
        "al": "Printimi fiskal është i ngadaltë"
      },
      "message": {
        "mk": "Работиме на тоа. Сметките се зачувуваат и ќе се испечатат.",
        "en": "We are on it. Bills are saved and will print.",
        "al": "Po punojmë për këtë. Faturat ruhen dhe do të printohen."
      },
      "startedAt": "2026-10-14T18:30:00+02:00"
    }
  ]
}
```

- `id` — anything unique; a date and a word is easiest. The apps remember a
  dismissed banner by it, so a new problem needs a new id.
- `severity` — `degraded` (slow or partly working), `down`, or `maintenance`.
- `services` — ids from `services.json`; may be empty.
- `title` and `message` need `mk` and `en`; `al` falls back to English.
- To close it: `"status": "resolved"` and `"resolvedAt": "<time>"`. It stays
  on the page under past problems for 14 days.

A mistake in the file (a missing field, an unknown service) fails the build
and names the problem; the page keeps its last good version.

## Running it locally

Needs Node 22, nothing else.

```sh
npm test
node scripts/check.mjs --data data      # check every service once
node scripts/build.mjs --data data --out site
open site/index.html
```

## Publishing — not done yet

The repository is private and the workflow does nothing until two repository
variables are set (Settings → Secrets and variables → Actions → Variables):

| Variable | Effect |
|---|---|
| `STATUS_CHECKS_ENABLED=true` | Starts the five-minute checks and the history |
| `PAGES_ENABLED=true` | Also publishes the site to GitHub Pages |

Before setting them, choose how it is hosted. See the pull request that added
this for the costs; in short:

1. **Make this repository public** (recommended). Actions minutes and Pages
   are free for public repositories, and nothing in it is secret — it holds
   public addresses and the incident text. Then Settings → Pages → Source:
   *GitHub Actions*.
2. **Keep it private** — needs a paid plan (GitHub Team) for Pages on a
   private repository, and a five-minute schedule bills about 8,640 Actions
   minutes a month (every run is rounded up to a minute), well over Team's
   included 3,000. Either pay the overage or change the schedule to every
   15 minutes (`*/15 * * * *`, about 2,900 minutes).

Then the address:

1. Settings → Pages → Custom domain: `status.detalica.com`.
2. In Cloudflare, a `CNAME` record `status` → `astraioncode.github.io`,
   **DNS only** (grey cloud) so GitHub can issue the certificate.
3. Tick *Enforce HTTPS* once the certificate is issued.
4. Set `VITE_STATUS_URL` / `EXPO_PUBLIC_STATUS_URL` in the apps to
   `https://status.detalica.com/status.json`.

GitHub runs scheduled workflows on a best-effort basis: under load a
five-minute schedule can slip by several minutes. The page shows the time of
the last check, and the apps ignore a `status.json` older than 30 minutes
rather than show a stale problem.
