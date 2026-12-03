# NH Site Docs

**In one sentence:** NH Site Docs is 12 Neighbours' shift app for Neighbourly Homes sites. Staff log notes, checks, incidents and handoffs on an approved work laptop, desktop or phone, even without internet, and managers get every site's records, schedule and reports in one place.

**In a paragraph (for staff, managers and funders):** It replaces the paper sheets and per-site spreadsheets with one app. Facilitators record the shift (notes, perimeter checks, participant in/out, room checks, incidents, handoffs) from the site's approved devices. Supervisors and managers review reports, build and publish the two-week schedule (staff get their shifts by email), manage rosters and participants, and see open follow-ups at a glance. Every entry is saved, signed and kept: formal reports become documents, older records move to a searchable archive, and nothing is ever deleted outright. Only 12 Neighbours accounts can sign in, each person sees only their own site, and facilitators can only use devices a manager has approved.

## Guides

| Guide | For |
|---|---|
| [docs/SITE-SETUP.md](docs/SITE-SETUP.md) | Adding a site, a manager, staff or a device (about 30 minutes per site) |
| [docs/HANDOVER.md](docs/HANDOVER.md) | Handing the whole app to a new owner (for example, Jamie) |
| [docs/SETUP.md](docs/SETUP.md) | Setting it up from nothing, and how every part works |
| [docs/STORAGE.md](docs/STORAGE.md) | Options for moving off Google Sheets and Drive |

## Repository layout

| Path | What it is |
|---|---|
| `src/shell.html` | The page's markup, with placeholders for the styles and scripts |
| `src/styles.css` | All styles, including the light and dark colour themes |
| `src/js/` | The app's code, one file per section (`01-core.js` … `20-boot.js`), joined in order into one script |
| `server/Code.gs` | The server (Google Apps Script). Pasted into Apps Script; not run from here |
| `config/config.js` | This deployment's settings: server address, sign-in client and domain |
| `assets/` | The 12 Neighbours logo and the app icons |
| `tests/server/` | Server tests run against a mock of Google's services: `node tests/server/gastest.js server/Code.gs` |
| `tests/app/check.js` | Checks a built app parses and has every file it needs |
| `build.py` | Builds `dist/` from the above: `python build.py` |
| `dist/` | Build output, not committed: `dist/app/` (the published app), `NH-Site-Docs-Offline.html` (an emergency single-device copy) and `NH-Site-Docs-Shared.html` |
| `.github/workflows/pages.yml` | On every push to `main`: tests, builds and publishes `dist/app/` to https://12ncameron.github.io/12Napp/ |

## Making a change

1. Edit `src/` (and `server/Code.gs` if the server changes).
2. `python build.py` and `node tests/server/gastest.js server/Code.gs`, then open `dist/NH-Site-Docs-Offline.html` to try it.
3. Push to `main`. The workflow publishes the app if the tests pass.
4. If `server/Code.gs` changed: paste it into Apps Script and deploy a new version. If the app needs the new server, raise `SERVER_API` in `server/Code.gs` first, so managers see a reminder until it's deployed.

No participant or staff data is stored in this repository. Records live in Google Drive and on signed-in devices.
