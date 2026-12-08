# Setup

## 1. Connect the Google Sheet (once, for all six sites)

Applications are saved to a Google Sheet you own. One sheet and one script serve every collection site, and each collection gets its own tab automatically.

1. Create a new Google Sheet (for example "Whitelist applications").
2. In the sheet, open **Extensions → Apps Script**.
3. Delete what's there, paste in everything from [`apps-script.gs`](apps-script.gs), and save.
4. Click **Deploy → New deployment**. Pick type **Web app** and set:
   - **Execute as:** Me
   - **Who has access:** Anyone
5. Click **Deploy**, allow the permissions Google asks for, then copy the **Web app URL** (it ends in `/exec`).
6. In this repo, open [`config.js`](config.js) and paste that URL into `sheetEndpoint`. Commit the change.

The same URL goes into `config.js` on all six sites.

Each row records the time, wallet, X handle, Discord username, answer, the piece the visitor got, and its traits. The script rejects a wallet or X handle that has already applied to the same collection.

If you edit the script later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

## 2. Everyday settings (`config.js`)

| Setting | What it does |
|---|---|
| `name` | Collection name shown everywhere on the site |
| `sheetEndpoint` | The Apps Script URL from step 1 |
| `open` | `false` closes applications |
| `xUrl`, `discordUrl` | Links in the top bar. Leave empty to hide them |
| `question` | The short-answer question on the form |

## 3. Renaming the collection or adding a domain

- **New name:** change `name` in `config.js`. To change the web address too, rename the repo in **Settings → General**. The GitHub Pages address follows the repo name.
- **Your own domain:** in **Settings → Pages → Custom domain**, enter the domain, then add the DNS records GitHub shows at your domain registrar.
