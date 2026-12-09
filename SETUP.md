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

Each row records the time, wallet, X handle, Discord username (game sites), answer, the piece the visitor got (game sites), its traits, the applicant's account ID, **X verified**, **Tasks** and a **Status**. The script rejects an account, wallet or X handle that has already applied to the same collection.

**Telling players where they stand:** pick a value in the **Status** column (dropdown): *Whitelisted*, *Waitlist* or *Not selected*. New rows start as *Under review*. Applicants see their status in **Your spot** at the top of the site whenever they log in, on any device: with Discord on Oddlings and GRIMKIN, with their verified X account on the other four. A **Progress** tab is also created; it keeps each applicant's progress and you can ignore it.

If you edit the script later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

## 2. Connect Discord login (Oddlings and GRIMKIN)

Players connect Discord instead of typing a username. Their real Discord name goes on the application, they can log back in any time to check if they made the list, and their progress (game passed, chosen piece, form draft) follows them to any device. One login works on both game sites. Drifters, Glyphs, AfterBots and Ink Pups don't use Discord (see step 3).

1. Open https://discord.com/developers/applications, click **New Application**, and name it (for example "Whitelist").
2. Open **OAuth2**. Copy the **Client ID**. No client secret is needed.
3. Under **Redirects**, add each site's address exactly, with the trailing slash, and save:
   - `https://solidity0.github.io/oddlings/`
   - `https://solidity0.github.io/grimkin/`
4. In both sites' [`config.js`](config.js), paste the Client ID into `discordClientId`. Optional:
   - `discordServerId`: your server's ID (Discord **Settings → Advanced → Developer Mode**, then right-click the server → **Copy Server ID**). Players then see whether they've joined it, with a join link from `discordUrl`.
   - `resultsDate`: when the list comes out, like `'Dec 20'`.

The script requires a login for every application. If you decide not to use Discord login on the game sites, set `REQUIRE_LOGIN = false` at the top of the script and redeploy.

If you move the sites to your own domain, add the new addresses under **Redirects** too.

## 3. Requirements (Drifters, Glyphs, AfterBots and Ink Pups)

These four sites have no game and no Discord. Applicants work through a checklist, and the application unlocks when every line is done:

1. **Verify your X account.** They post a one-time code from their X account and paste the link; the script reads the post back through X's public embed (no X API key needed), like Raffix. This is also their login: they come back any time, verify again, and see their status. One verification works on all four sites.
2. **Follow** your collection's X account.
3. **Like and repost** each pinned post. The real posts are shown on the page.

Set them in that site's [`config.js`](config.js). The Apps Script reads the same file from the live site, so the checks can't be skipped from a browser. After editing, allow up to 10 minutes for the script to pick up the change.

| Setting | What to put in |
|---|---|
| `xHandle` | Your collection's X account, like `'driftersnft'` |
| `pinnedPosts` | Links to the posts to like and repost: `['https://x.com/driftersnft/status/1234567890']`. On X, open the post → **Share** → **Copy link** |

X doesn't let websites see who followed, liked or reposted without its paid API, so those count once the buttons are used. Raffix works the same way. Spot-check your winners before the list goes out: the **Tasks** column shows what each applicant did, and **X verified** shows their X handle is really theirs.

The verification post includes the applicant's code and a link to your first pinned post, so it also spreads the post.

Once a collection has a Discord server, Discord requirements (server member, roles, account age) can be added back; they're built into the script.

## 4. Everyday settings (`config.js`)

| Setting | What it does |
|---|---|
| `name` | Collection name shown everywhere on the site |
| `sheetEndpoint` | The Apps Script URL from step 1 |
| `open` | `false` closes applications |
| `xUrl`, `discordUrl` | Links in the top bar. Leave empty to hide them |
| `question` | The short-answer question on the form |
| `discordClientId` | Game sites: Discord app Client ID (step 2). Empty keeps a plain username box |
| `discordServerId` | Game sites, optional: your Discord server ID, to show players whether they've joined |
| `resultsDate` | Optional: when the list comes out, shown in **Your spot** |
| `musicUrl` | Optional: a link to your own MP3 to play as the site's music instead of its built-in track |
| `music` | `false` turns the music and its button off |

## 5. Renaming the collection or adding a domain

- **New name:** change `name` in `config.js`. To change the web address too, rename the repo in **Settings → General**. The GitHub Pages address follows the repo name.
- **Your own domain:** in **Settings → Pages → Custom domain**, enter the domain, then add the DNS records GitHub shows at your domain registrar.
