# WorkRadar

WorkRadar gives a manager one view of their team's work from Slack, Jira, GitHub and Email,
so they can see in under a minute:

- the top work for the day
- what happened today
- what needs attention right now
- who is blocked

This is an MVP. It uses mock data (25 work items, 6 team members) instead of real integrations.

## Features

| Screen | What it does |
|---|---|
| Dashboard | Counts (open, critical, blocked, done today), the AI summary card in 4 sections, the top 5 items and a team load chart |
| Priority feed | All items sorted by a priority score, with filters for source, status and assignee |
| Item detail | Full item, blocked reason, activity history, and the actions Assign, Mark done (and Reopen), Snooze (1 hour, tomorrow 9 AM, next week) |
| Search | Live search by title, description, person, source or ticket number |
| Empty and error states | "No results", "No items match these filters", "All caught up", "Item not found", page not found, and a simulated Jira sync error (button in the sidebar) |

Every action is saved: in your Supabase database when it's connected, otherwise in the browser's localStorage.
"Reset demo data" in the sidebar puts everything back. Each action shows a toast with Undo.

## How to run it

No install and no build step. It's plain HTML, CSS and JavaScript.

- **With sample data:** unzip the folder and double-click `index.html`. It opens in Chrome, Edge, Firefox or Safari.
- **With your Supabase database:** follow Part A below, then open `index.html` again.
- **As a public website on GitHub Pages:** follow Part B below.

The sidebar shows which one you're using: "Data: Supabase database (live)" or "Data: sample data in this browser".
If config.js is filled in but Supabase can't be reached, the app shows a message and falls back to the sample data.

## Part A: put the data in Supabase (about 5 minutes)

1. Go to supabase.com and click **Start your project**. Sign in with your GitHub account.
2. Click **New project**. Type the name `workradar`, click **Generate a password** (you won't need it again for this),
   pick the region closest to you, and click **Create new project**. Wait 1 to 2 minutes until it's ready.
3. In the left menu, click **SQL Editor**, then **New query** (the + button).
4. Open the file `supabase.sql` from this folder in Notepad (Windows) or TextEdit (Mac). Select all, copy,
   and paste it into the SQL Editor.
5. Click **Run**. Supabase warns that the query deletes tables. That's expected (it only deletes WorkRadar's own
   tables, so you can run it again to reset the demo). Click **Run this query**. At the bottom you should see `25`.
6. In the left menu, click **Table Editor**. You'll see three tables: `team_members` (6 rows),
   `work_items` (25 rows) and `item_activity` (empty until you use the app). This is the screen to show in your demo.
7. Get your two keys: click the **Connect** button at the top of the project page (or open
   **Project Settings > API Keys** and **Project Settings > Data API**). Copy:
   - the **Project URL**, like `https://abcdefgh.supabase.co`
   - the **publishable key** (starts with `sb_publishable_`) or the legacy **anon public** key (starts with `eyJ`).
   Don't use the secret or service_role key.
8. Open `config.js` in Notepad or TextEdit and paste them between the quotes:
   ```js
   window.WR_CONFIG = {
     supabaseUrl: "https://abcdefgh.supabase.co",
     supabaseAnonKey: "sb_publishable_..."
   };
   ```
   Save the file.
9. Double-click `index.html`. The sidebar now says **Data: Supabase database (live)**.
   Open an item and click **Mark done**, then refresh the `work_items` table in Supabase: its status is now `done`,
   and a new row appears in `item_activity`.

About security: the publishable (anon) key is designed to be public, so it's fine in `config.js` and on GitHub.
But the demo policies in `supabase.sql` let anyone with that key read the tables and change work items.
That's fine for mock data only. A real product would require sign-in and limit each manager to their own team.

## Part B: save it on GitHub and get a live link (about 5 minutes)

1. Go to github.com and sign in. Click the **+** at the top right, then **New repository**.
2. Name it `workradar`, choose **Public** (GitHub Pages is free for public repositories), and click **Create repository**.
3. On the next page, click the link **uploading an existing file**.
4. Open the unzipped `workradar` folder on your computer, select everything inside it
   (`index.html`, `config.js`, `supabase.sql`, the `css` and `js` folders and the .md files) and drag it onto the page.
   Check that the `css` and `js` folders show up in the list.
5. Scroll down and click **Commit changes**.
6. Click **Settings** (top of the repository), then **Pages** in the left menu.
7. Under **Build and deployment**, set **Source** to **Deploy from a branch**, **Branch** to **main** and the folder to
   **/ (root)**. Click **Save**.
8. Wait 1 to 2 minutes and refresh the page. A box shows your site's address, like
   `https://your-username.github.io/workradar/`. Open it. That's the live link to submit, and it talks to Supabase.

If you fill in `config.js` after uploading, open `config.js` on GitHub, click the pencil icon, paste the two values,
and click **Commit changes**. The live site updates in about a minute.

## Project structure

```
workradar/
  config.js         your Supabase Project URL and key (empty = sample data)
  supabase.sql      creates the database tables and inserts the 25 items and 6 people
  index.html        page shell: sidebar, top search bar, the #view area, toast
  css/styles.css    all styling (light and dark theme, mobile layout)
  js/data.js        mock data: team members and 25 work items
  js/store.js       loads items from Supabase (or the sample data) and saves every action
  js/summary.js     priority score and the AI summary generator
  js/app.js         screens (dashboard, feed, search, detail), routing and button actions
```

## How the "AI" works in this MVP

`js/summary.js` builds the summary from the live item data with rules and sentence templates,
so the demo works offline and needs no API key. It always reflects the current state:
if you mark an item done or snooze it, the summary changes. "Regenerate" rewords the headline.

In production, the same function would send the item list to an LLM (for example Claude,
called from a Supabase Edge Function so the API key stays on the server) and show its answer.
The prompt is written in the comment at the top of `js/summary.js`.

The priority score (also in `summary.js`) is: base points by priority (Critical 100, High 60,
Medium 30, Low 10), plus 25 if blocked, plus 15 if nobody owns it, plus 10 if under 2 hours old,
plus 8 if over a day old, minus 5 if already in progress.

## Where AI was used

- Claude (Anthropic) generated the first version of all code, the mock data and this README
  from the assignment brief.
- See `AI_LOG.md` for the prompts, decisions and what was changed by hand.

## Next steps (not in the MVP)

- Real integrations: Slack, Jira, GitHub and Gmail APIs writing into the Supabase work_items table
- Real LLM summary through a Supabase Edge Function
- Sign-in for managers, with each manager seeing only their team
- Sync actions back to the source tool (for example, Assign in WorkRadar updates the Jira ticket)
- Notifications when a critical item arrives
