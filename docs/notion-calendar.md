# Website calendar from Notion

The calendar on [tritonneurotech.com/calendar](https://tritonneurotech.com/calendar/) and the
subscribable feed at `/calendar.ics` are built from the club's Notion **Calendar** database.

```
Notion "Calendar" DB ──(GitHub Action: Update calendar from Notion)──▶ src/data/calendar.json (committed)
                                                                          │
                                                       Deploy site ◀──────┘  /calendar  +  /calendar.ics
```

- `scripts/fetch-notion-calendar.mjs` reads the database and writes `src/data/calendar.json`.
  Without `NOTION_TOKEN` it does nothing, so every normal build (and every officer edit on GitHub)
  just uses the committed snapshot.
- `.github/workflows/notion-calendar.yml` runs the script, commits the snapshot to `main` if it
  changed, and starts the **Deploy site** workflow. It runs when an officer presses the button
  (below), and on its own every 6 hours as a fallback.
- The page sorts upcoming items first and moves past ones into "Earlier this year" in the visitor's
  browser, so it stays right between rebuilds.

## What shows on the website

A row appears on the public site only if **both** are true:

1. its **Show on website** checkbox is ticked (a missing or unticked box means hidden), and
2. its **Type** is **Event** or **Deadline**. Marketing and Task rows, and the untyped
   "Week N" / "Finals Week" markers, never show, even if the box is ticked.

Event and Deadline are styled differently (deadlines are pink and marked "Due").
Each item shows its **Name** and **Date** only: no descriptions, people or other properties leave Notion.

Tips for officers:

- Give the row a time in **Date** to show a time (e.g. GBM 4:30–7:30pm); use an end date for multi-day items.
- Two or more back-to-back all-day rows with the same name and type (e.g. HACKATHON on Feb 6 and
  Feb 7) are shown as one range.
- A name containing "potential", "tentative", "TBD" or "TBA", or ending in "?", is labelled tentative.
- If every row is unticked, the update refuses to empty the website calendar (it fails instead), so a
  mis-renamed checkbox can't wipe the page. To clear it on purpose, run the script locally with `ALLOW_EMPTY=1`.

## One-time setup (a workspace owner + a GitHub repo admin)

### 1. Add the checkbox in Notion
In the Calendar database, add a property named exactly **`Show on website`**, type **Checkbox**.
Tick it on every row that should be public.

### 2. Create a Notion integration (read-only)
1. Go to <https://www.notion.so/profile/integrations> → **New integration**.
2. Name: `TNT website calendar`. Workspace: the club workspace. Type: **Internal**.
3. Under **Capabilities**, tick only **Read content**. Untick *Update content*, *Insert content*,
   and set user information to **No user information**. Save.
4. Copy the **Internal Integration Secret** (starts with `ntn_`). Don't paste it anywhere except step 4.

Internal integrations are free on Notion's Free plan.

### 3. Share the Calendar database with it
Open the **Calendar** database as a full page → **•••** (top right) → **Connections** →
**Connect to** → `TNT website calendar` → Confirm. (Without this, the Action fails with
`object_not_found`.)

### 4. Add the GitHub secret
In <https://github.com/Triton-Neurotech/tritonneurotech.com/settings/secrets/actions>:

| Kind | Name | Value |
| --- | --- | --- |
| **Secret** | `NOTION_TOKEN` | the `ntn_…` secret from step 2 |
| Variable (optional) | `NOTION_CALENDAR_DB_ID` | `41a024ba8e3580e08796d1b8e563adca` (already the default) |

Nothing else is needed: the workflow uses the built-in `GITHUB_TOKEN` to commit and to start the
deploy, and `main` has no branch protection that would block it.

### 5. Test it
Actions → **Update calendar from Notion** → **Run workflow** (tick "Redeploy" the first time).
The run should commit `Update calendar from Notion` (replacing the seed snapshot with real Notion
rows) and then a **Deploy site** run should start. Check /calendar after about a minute.

## The "Update website" button in Notion

Notion's **Free** plan has buttons, but the button action **Send webhook** (and database automations
with webhooks) need a paid plan. So the reliable free option is a **link**:

### Recommended: link to the GitHub "Run workflow" page
At the top of the Calendar page in Notion, add a callout:

> 🔄 **Changed the calendar?** [Update the website now](https://github.com/Triton-Neurotech/tritonneurotech.com/actions/workflows/notion-calendar.yml) → click **Run workflow** → **Run workflow**. It's live in about 2 minutes. (It also updates by itself every 6 hours.)

- Works on the Free plan, needs no extra service, and GitHub checks who presses it.
- Officers who press it need a GitHub account with **Write** access to the repo
  (Settings → Collaborators and teams, or the org team).
- On a phone, the GitHub mobile app or the mobile site both show the Run workflow button.

### Optional: one-click link for officers without GitHub access
If officers without repo access should be able to update it, put a tiny relay in front of the
workflow, e.g. a free Cloudflare Worker. Nobody has set this up; it needs an account and a token:

1. Create a **fine-grained personal access token** (or GitHub App) limited to this one repo with
   **Actions: Read and write** only. (It starts the workflow via `workflow_dispatch`; this needs less
   access than `repository_dispatch`, which needs Contents write.)
2. Deploy this Worker with two secrets, `GH_TOKEN` (the token) and `KEY` (a long random string):

   ```js
   export default {
     async fetch(req, env) {
       const url = new URL(req.url);
       if (url.searchParams.get('key') !== env.KEY) return new Response('Not found', { status: 404 });
       // GET shows a confirm button, so link previews and prefetching never trigger a run.
       if (req.method !== 'POST') {
         return new Response(`<form method="post"><button style="font-size:1.4em">Update the website calendar</button></form>`,
           { headers: { 'content-type': 'text/html' } });
       }
       const r = await fetch('https://api.github.com/repos/Triton-Neurotech/tritonneurotech.com/actions/workflows/notion-calendar.yml/dispatches', {
         method: 'POST',
         headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'tnt-calendar-relay' },
         body: JSON.stringify({ ref: 'main' }),
       });
       return new Response(r.ok ? 'Started. The website updates in about 2 minutes.' : `GitHub said ${r.status}`);
     },
   };
   ```
3. In Notion, link "Update the website" to `https://<worker>.workers.dev/?key=<KEY>`. Anyone with the
   link can start a run (harmless: it only re-reads Notion), so keep it on the officers' page.

If the workspace ever moves to a paid plan, a real Notion button with **Send webhook** can call the
same Worker, or GitHub's `repository_dispatch` API directly with event type `notion-calendar-update`
(the workflow already listens for it).

## Running it locally

```sh
NOTION_TOKEN=ntn_... NOTION_CALENDAR_DB_ID=41a024ba8e3580e08796d1b8e563adca npm run calendar:fetch
npm run build   # also runs the fetch first, as "prebuild"; without a token it just uses the snapshot
```

## Good to know

- The 6-hour schedule only runs from `main`, and GitHub pauses scheduled workflows after 60 days with
  no commits to the repo; pressing the button (or any commit) wakes it up again.
- The snapshot has no timestamp, so the Action only commits when something public actually changed.
- The fetch uses Notion API version `2022-06-28`. If Notion ever retires it, update the
  `Notion-Version` header and endpoint in the script.
- Subscribers to `/calendar.ics` (Google, Apple, Outlook) pick up changes on their own schedule,
  usually within 6–24 hours.
