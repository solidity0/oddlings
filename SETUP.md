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

**Telling players where they stand:** pick a value in the **Status** column (dropdown): *GTD*, *FCFS*, *Waitlist* or *Not selected* (GTD and FCFS show on the applicant's card as "Selected · GTD" / "Selected · FCFS"). New rows start as *Under review*. Applicants see their status in **Your spot** at the top of the site whenever they log in, on any device: with Discord on Oddlings and GRIMKIN, with their verified X account on the other four. A **Progress** tab is also created; it keeps each applicant's progress and you can ignore it.

If you edit the script later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

## 2. Discord login (not used for now)

All six sites now sign applicants in with X (step 3), so you don't need a Discord app. Leave `discordClientId` empty.

## 3. The 3-step panel (all six sites)

Every site has the same three steps. On Oddlings and GRIMKIN they appear under the game once it's passed; on the other four they're right on the page.

1. **Post about the collection on X.** Applicants enter their handle, get a ready-made post about the collection (ending with their personal code), post it with one tap and paste the link back. The script reads the post back through X's public embed (no X API key needed), then shows their profile picture and checks the account is at least `minXAgeDays` old. This is also their login: they come back any time and see their status. X doesn't share follower counts this way, so there's no follower check.
2. **Follow, like and repost.** Follow your collection's X account, then like and repost each pinned post. Each button turns into a ✓ once used.
3. **Submit your wallet.** After sending, they see their wallet with a status badge (PENDING, WHITELISTED, WAITLIST or NOT SELECTED, from the **Status** column in your sheet) and a **Change wallet** button. Changing it updates the **Wallet** cell on their row.

Set these in each site's [`config.js`](config.js). The Apps Script reads the same file from the live site, so the checks can't be skipped from a browser. After editing, allow up to 10 minutes for the script to pick up the change.

| Setting | What to put in |
|---|---|
| `xHandle` | Your collection's X account, like `'freqletsnft'` |
| `pinnedPosts` | Links to the posts to like and repost: `['https://x.com/freqletsnft/status/1234567890']`. On X, open the post → **Share** → **Copy link** |
| `minXAgeDays` | Youngest X account allowed to apply, in days. `30` by default; `0` turns the check off |
| `postText` | Optional: your own words for the step 1 post. The site link, your announcement, your @handle, a #hashtag and the applicant's code are added after it automatically |
| `walletLabel` | Optional word for step 3: `'Ordinals'` shows "Submit your Ordinals wallet" |

Until `xHandle` or `pinnedPosts` is set, step 2 says the account and announcement go up soon, and step 3 stays locked.

X doesn't let websites see who followed, liked or reposted without its paid API, so those count once the buttons are used. Spot-check your winners before the list goes out: the **Tasks** column shows what each applicant did, and **X verified** shows their X handle is really theirs.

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
