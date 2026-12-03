# Moving off Google Sheets and Drive: options

**Today:** the app keeps its records in Google Sheets, writes formal reports as Google Docs, and runs its server as a Google Apps Script. Google sign-in (12 Neighbours accounts) controls who gets in.

**Why it's replaceable:** the app talks to its server through one function and 12 named requests (`whoami`, `changes`, `put`, `remove`, the archive, devices, schedule emails, imports). Everything else in the app works the same whatever answers those requests. A new server that answers the same requests can replace the Google one. The app needs one line changed in `config/config.js`, and staff don't notice.

## The options

| | A. Stay on Google (today) | B. Own server and database | C. A hosted database service (Supabase, Firebase…) |
|---|---|---|---|
| Where records live | Google Sheets and Drive | A database 12 Neighbours controls (SQLite or PostgreSQL) | The service's database |
| Third party holding the data | Google | Only the machine's host (or none, on 12N's own hardware) | The service |
| Monthly cost | $0 (already in Workspace) | About $10–25 for a small Canadian server, plus backups | $0–25 |
| Speed and capacity | Fine at today's size; slows past about 20 devices open at once | Fast; thousands of entries a day is easy | Fast |
| Formal reports | Google Docs | PDFs made by the server, kept with the records | PDFs, in their file storage |
| Schedule emails | Gmail, from the script owner | 12 Neighbours' email (SMTP) | An email service |
| Upkeep | None | Security updates, monitoring and tested backups: someone has to own this | Low |
| Effort to switch | None | Rewrite the server (about 1,300 lines), move the data, run both side by side for a few weeks | Similar to B, and still a third party |

**Fully standalone** (no third party at all) means option B on a computer 12 Neighbours owns, kept in the office. That also means 12 Neighbours keeps it running, patched, backed up and reachable from every site, around the clock. For a small team, a Canadian-hosted server under 12 Neighbours' own account is usually the safer version of B: the data is still in 12 Neighbours' own database, and it can move to its own hardware later.

## Recommendation

1. **Keep Google sign-in in any case.** It's identity, not storage: staff already have the accounts, and it brings two-step verification and instant shut-off when someone leaves.
2. **If leaving Google storage is the goal, choose B**: a small server with a PostgreSQL database, hosted in Canada under a 12 Neighbours account. It would include nightly encrypted backups to a second location and PDF reports.
3. **Plan it as its own project:**
   - build the new server against the same requests, tested with the existing test suite
   - copy everything across from the Sheets
   - run both for two to four weeks, comparing them
   - switch `config/config.js` over, keeping Google as a read-only backup for a while
4. **Settle who maintains it first.** If nobody can, staying on Google (option A) is the safer choice. With the recent changes (site files, yearly archive, tab caching, the server version banner) it holds up well at today's size.
