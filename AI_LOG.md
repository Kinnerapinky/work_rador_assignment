# AI usage log for WorkRadar

Use this as the raw material for your AI Workflow document.

## AI tools used

- **Claude (Anthropic), in Claude Duet:** planned the MVP, wrote all the code, the mock data, the README and this log.
- Testing: the code was run in a headless test browser (jsdom) to check every screen and action.

## Significant prompts

1. The full assignment brief, then: "You build it for me."
2. The build instructions given to the AI (summarized):
   "Build WorkRadar, a web app that gives a manager one consolidated view of their team's work
   across Slack, Jira, GitHub and Email, using mock data. Include a dashboard with an AI summary
   in four sections (Top work today, What happened today, Needs attention now, Who is blocked)
   and counts; a priority feed filterable by source, status and assignee; an item detail page
   with Assign, Mark done and Snooze (1 hour, tomorrow, next week); search by title, person or
   source; empty and error states. About 25 items and 6 people. Save actions in localStorage.
   Clean modern UI with a left sidebar and badges. No build step."
3. The summary prompt that a real LLM would get (written into `js/summary.js`):
   "You are a chief of staff for an engineering manager. From these work items, write 4 short
   sections: Top work today, What happened today, Needs attention now, Who is blocked.
   Name people and items. Max 3 bullets each."

4. Second request: "I wanted to see it in Supabase also ... to see how the database is showing. And also I just
   wanted to save it in the GitHub account." The AI added a Supabase database (supabase.sql, config.js)
   and step-by-step setup instructions for Supabase and GitHub Pages in the README.

## What AI generated

- All files: `index.html`, `css/styles.css`, `js/data.js`, `js/store.js`, `js/summary.js`, `js/app.js`
- The 25 mock work items and 6 team members
- The priority scoring rule and the summary templates
- README.md and WALKTHROUGH.md
- `supabase.sql` (3 tables, row level security policies, all mock rows) and `config.js`
- The Supabase connection in `js/store.js`, with automatic fallback to sample data

## Decisions and changes made during the build

- **First version of the summary repeated itself.** "Top work today" and "Needs attention now"
  listed the same three critical items. Changed so "Needs attention" shows critical items and
  items with no owner, and "Top work" shows the next most important items.
- **The "Needs attention" list cut off unassigned work** because there were 4 critical items.
  Changed to show at most 3 critical plus 2 unassigned items.
- **The headline lowercased the item title** ("eu cards"). Changed to quote the title as written.
- **Supabase was added as an option, not a requirement.** The app reads `config.js`: if it's empty, or Supabase
  can't be reached, it shows a message and uses the sample data, so the demo can't break.
- **The SQL was tested** in a local Postgres database: it runs twice in a row without errors (so it can reset
  the demo), and the public (anon) role can update items and add history rows.
- **Pinned the Supabase library to a recent version** (2.120.0) so the new `sb_publishable_` keys work.
- Added **Undo** on every action, a **Reset demo data** button, and a **Simulate a sync error**
  button so the error state can be shown in the demo.

Add your own manual changes here (for example: wording, colors, extra mock items) so your
document shows what you changed yourself.

## Key trade-offs

| Decision | Why | What we gave up |
|---|---|---|
| Rule-based summary instead of a real LLM call | Works offline, free, instant and the same every time in a demo; no API key in the browser | Less natural wording; can't spot patterns the rules don't cover |
| Mock data instead of real integrations | The brief allows it; integrations would take days (auth, API limits) | No live data |
| Supabase with open demo policies (no sign-in) | Real database you can show, set up in 5 minutes | Anyone with the public key can change the mock data; a real product needs sign-in and per-team rules |
| Fallback to localStorage when Supabase isn't set up | The app always works, even offline or without keys | Two code paths to maintain |
| Plain HTML/JS, no framework or build step | Anyone can open it by double-clicking; easy to host | Less structure than React for a bigger app |
| Simple point-based priority score | Easy to explain and adjust | Doesn't learn from what the manager actually opens first |
