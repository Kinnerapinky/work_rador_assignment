# WorkRadar code walkthrough (for your demo video)

Use this to explain the code in plain words. Each file has one job.

## 1. index.html: the frame of the page

It draws the parts that never change: the dark sidebar on the left (logo, Dashboard,
Priority feed, Search, and the list of sources), the search bar at the top, and one empty
area called `view`. Every screen is drawn inside `view`. At the bottom it loads the four
JavaScript files in order.

What to say: "The page is a single-page app. The frame stays the same and only the middle part changes."

## 2. js/data.js: the mock data

A list of 6 team members and 25 work items. Each item has a title, description, source
(Slack, Jira, GitHub or Email), priority (Critical, High, Medium, Low), status (open, in progress,
blocked, done), who it's assigned to, and for blocked items, why it's blocked.
Times are written as "minutes ago" so the demo always looks like it happened today.

What to say: "Instead of connecting real tools, I used realistic sample data. In a real product,
this would come from Slack, Jira, GitHub and Email through their APIs."

## 3. config.js and supabase.sql: the database

`supabase.sql` creates three tables in Supabase: `team_members`, `work_items` and `item_activity`
(the history of every action), and fills them with the same 25 items and 6 people.
`config.js` holds the Supabase address and public key. If it's empty, the app uses the sample data instead.

## 4. js/store.js: loads the data and saves every action

When the app starts, the store checks `config.js`. If Supabase is set up, it reads the three tables.
Every Assign, Mark done and Snooze updates the row in `work_items` and adds a row to `item_activity`.
If Supabase isn't set up or can't be reached, it uses `data.js` and saves changes in the browser.

What to say: "The app reads and writes a real Postgres database in Supabase. When I mark this done,
you can see the row change in the Supabase table editor. If the database is down, the app falls back
to sample data and tells you, so it never shows a blank screen."

## 5. js/summary.js: the AI part

Two things live here:

- **Priority score.** Every item gets points: Critical 100, High 60, Medium 30, Low 10,
  plus extra if it's blocked, has no owner, or is brand new. The feed is sorted by this score.
- **The AI summary.** It looks at all open items and writes the 4 sections: Top work today,
  What happened today, Needs attention now, Who is blocked, plus a one-sentence headline.
  For the MVP it uses rules and sentence templates, so it works without an API key.
  The comment at the top shows the prompt that would be sent to an LLM like Claude in production.

What to say: "I kept the AI rule-based for the MVP so the demo is reliable and free. The summary
updates live: if I mark something done, it disappears from the summary."

## 6. js/app.js: the screens and buttons

- **Routing:** the address ends in `#dashboard`, `#feed`, `#search` or `#item-12`. When it
  changes, `render()` draws the matching screen.
- **Screens:** `dashboard()`, `feed()`, `search()` and `detail()` each build the HTML for one screen.
- **Actions:** one click listener handles every button using a `data-act` label
  (assign, done, snooze, reopen, regen, retry and so on). After an action it saves,
  redraws the screen and shows a small message with Undo.
- **Empty and error states:** "No results", "No items match these filters", "Item not found",
  and the simulated Jira sync error.

## 7. css/styles.css: the look

Navy sidebar, sky blue for selection and highlights, orange only for Critical items and
problems, so the eye goes straight to what's urgent. It also switches to a dark theme and a
phone layout automatically.

## Demo path (about 3 minutes of the video)

1. Dashboard: read the AI headline, point at the 4 sections and the counts.
2. Click "Regenerate" to show the summary being rewritten.
3. Click a "Needs attention" item to open its detail page. Assign it to someone, then Undo.
4. Mark it done. Go back to the dashboard: the counts and summary changed.
5. Priority feed: filter by Jira, then by "Blocked", then pick a person with nothing matching to show the empty state.
6. Search "Priya", then search "zzz" to show "No results".
7. Sidebar: "Simulate a sync error" to show the error state, then Retry.
8. Reload the page to show the changes were saved.
9. If Supabase is connected: open the Supabase Table Editor next to the app, mark an item done, refresh the
   `work_items` table and show the status changed and a new row in `item_activity`.
