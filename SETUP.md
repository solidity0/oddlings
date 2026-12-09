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

Each row records the time, wallet, X handle, Discord username, answer, the piece the visitor got, its traits, the player's Discord ID and a **Status**. The script rejects a Discord account, wallet or X handle that has already applied to the same collection.

**Telling players where they stand:** pick a value in the **Status** column (dropdown): *Whitelisted*, *Waitlist* or *Not selected*. New rows start as *Under review*. Players see their status in **Your spot** at the top of the site whenever they log in with Discord, on any device. A **Progress** tab is also created; it keeps each player's game progress and you can ignore it.

If you edit the script later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

## 2. Connect Discord login (once, for all six sites)

Players connect Discord instead of typing a username. Their real Discord name goes on the application, they can log back in any time to check if they made the list, and their progress (game passed, chosen piece, form draft) follows them to any device. One login works on all six sites.

1. Open https://discord.com/developers/applications, click **New Application**, and name it (for example "Whitelist").
2. Open **OAuth2**. Copy the **Client ID**. No client secret is needed.
3. Under **Redirects**, add each site's address exactly, with the trailing slash, and save:
   - `https://solidity0.github.io/drifters/`
   - `https://solidity0.github.io/glyphs/`
   - `https://solidity0.github.io/oddlings/`
   - `https://solidity0.github.io/afterbots/`
   - `https://solidity0.github.io/ink-pups/`
   - `https://solidity0.github.io/grimkin/`
4. In each site's [`config.js`](config.js), paste the Client ID into `discordClientId`. Optional:
   - `discordServerId`: your server's ID (Discord **Settings → Advanced → Developer Mode**, then right-click the server → **Copy Server ID**). Players then see whether they've joined it, with a join link from `discordUrl`.
   - `resultsDate`: when the list comes out, like `'Dec 20'`.

The script requires a Discord login for every application. If you decide not to use Discord login, set `REQUIRE_DISCORD = false` at the top of the script and redeploy.

If you move the sites to your own domain, add the new addresses under **Redirects** too.

## 3. Requirements (Drifters, Glyphs, AfterBots and Ink Pups)

These four sites have no game. Applicants work through a checklist, and the application unlocks when every line is done. Set the requirements in that site's [`config.js`](config.js). The Apps Script reads the same file from the live site, so the checks can't be skipped from a browser. After editing, allow up to 10 minutes for the script to pick up the change.

| Setting | Requirement | How it's checked |
|---|---|---|
| `minAccountAgeDays` | Discord account at least this many days old (blocks fresh alts). `0` turns it off | From the Discord account ID |
| `discordServerId`, `discordServerName`, `discordUrl` | Member of your server, with the rules screening accepted. `discordUrl` is the invite link | Live with Discord, again when they apply |
| `discordRoles` | Has one of these roles, written `'roleId:Role name'` (right-click a role → **Copy Role ID**) | Live with Discord, again when they apply |
| `linkX` | Proves they own their X account by posting a one-time code | X's public embed, like Raffix. One X account per Discord account |
| `xHandle` | Follows your collection's X account | The follow button was used |
| `pinnedPosts` | Likes and reposts each of these posts. Paste the full post links | The like and repost buttons were used |

X doesn't let websites see who followed, liked or reposted without its paid API, so those three count once the buttons are used. Raffix works the same way. Spot-check your winners before the list goes out: the **Tasks** column shows what each applicant did, and **X verified** shows that their X handle is really theirs.

The verification post applicants send includes their code and a link to your first pinned post, so it also spreads the post.

## 4. Everyday settings (`config.js`)

| Setting | What it does |
|---|---|
| `name` | Collection name shown everywhere on the site |
| `sheetEndpoint` | The Apps Script URL from step 1 |
| `open` | `false` closes applications |
| `xUrl`, `discordUrl` | Links in the top bar. Leave empty to hide them |
| `question` | The short-answer question on the form |
| `discordClientId` | Discord app Client ID (step 2). Empty keeps a plain username box |
| `discordServerId` | Optional: your Discord server ID, to show players whether they've joined |
| `resultsDate` | Optional: when the list comes out, shown in **Your spot** |

## 5. Renaming the collection or adding a domain

- **New name:** change `name` in `config.js`. To change the web address too, rename the repo in **Settings → General**. The GitHub Pages address follows the repo name.
- **Your own domain:** in **Settings → Pages → Custom domain**, enter the domain, then add the DNS records GitHub shows at your domain registrar.
