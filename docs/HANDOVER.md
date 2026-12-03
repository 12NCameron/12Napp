# Handing NH Site Docs to a new owner

Use this to hand the whole app to Jamie (or anyone taking it over). It takes about 30 minutes with both people present. Nothing stops working during the handover, and nobody has to reinstall the app.

## What there is to hand over

| Piece | Where it is | Who should own it |
|---|---|---|
| The records: central sheet, site files, Docs, archive, backups | Google Drive, in the **NH Site Docs** folder | A 12 Neighbours **shared drive** (best), or the new owner |
| The server (the script on the central sheet) | Apps Script, attached to the central sheet | Moves with the central sheet |
| The sign-in client | Google Cloud, project **NH Site Docs** | The new owner, added as **Owner** |
| The app's code and publishing | GitHub repository **12NCameron/12Napp** (private) | A 12 Neighbours GitHub organization, or the new owner |
| The app's address | `https://12ncameron.github.io/12Napp/` | Ideally a 12 Neighbours domain (see step 5) |

## Checklist

**1. Records (Google Drive)**
- [ ] Best: create a 12 Neighbours **shared drive** (for example *NH Site Docs*), add the new owner as Manager, and move the whole NH Site Docs folder into it. Files in a shared drive belong to 12 Neighbours, so nothing is lost when anyone leaves. Then skip to step 2.
- [ ] Otherwise, transfer ownership: in Apps Script, set `var NEW_OWNER = 'new.owner@12neighbours.com';` at the top of the script, save, and run **transferOwnership**. Run it again until it says **Done**.

**2. Server (as the new owner)**
- [ ] Open the central sheet → **Extensions → Apps Script** → run **setup**. This moves the timers (Docs every 5 minutes, the daily maintenance and the weekly backup) and email sending to the new owner's account.
- [ ] **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. Edit the existing deployment; don't make a new one, so the address stays the same.
- [ ] On the **Access** tab, check the new owner is **Administrator**.

**3. Sign-in (Google Cloud)**
- [ ] console.cloud.google.com → project **NH Site Docs** → **IAM** → add the new owner as **Owner**. If the only owner's account is ever closed, sign-in stops working.

**4. Code and publishing (GitHub)**
- [ ] Best: create a 12 Neighbours GitHub organization and **transfer** the repository to it (Settings → General → Transfer ownership). Otherwise add the new owner as an admin collaborator.
- [ ] Private repositories only publish to GitHub Pages on a paid plan. If the new owner's account or organization is on the free plan, host the app on Netlify or Cloudflare Pages instead (both free for private repositories). See "Moving the app to a new repository or address" in [SETUP.md](SETUP.md).

**5. The address (recommended once)**
- [ ] Give the app its own address, such as `docs.12neighbours.com` (GitHub: Settings → Pages → Custom domain). Every future move then keeps the same address, so nobody reinstalls. Add the new address to the sign-in client's **Authorized JavaScript origins**.

**6. Check it works**
- [ ] The new owner signs in to the app and opens **Sites & Export**: the data sheet links work.
- [ ] Save a test shift note, then delete it.
- [ ] The next day, the **Backups** folder has a new dated folder, or run **backupNow** in Apps Script to check right away.

## What the new owner needs to know

- **Day to day there's nothing to run.** The timers write Docs, keep managers' folder access current and make backups.
- **Updating:** code changes are pushed to GitHub, which tests and publishes the app. If `server/Code.gs` changed, paste it into Apps Script and deploy a new version. The app shows managers a banner if the server is behind.
- **Access:** people are added and removed on the central sheet's **Access** tab. Devices are approved in the app (**This site → Devices**).
- **Help:** [SETUP.md](SETUP.md) explains every part. [SITE-SETUP.md](SITE-SETUP.md) covers adding sites, managers and devices.
