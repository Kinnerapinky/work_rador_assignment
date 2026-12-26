-- WorkRadar database setup for Supabase
-- How to use: Supabase dashboard > SQL Editor > New query > paste this whole file > Run.
-- Running it again deletes and recreates the tables, which resets the demo data.
--
-- Security note: these demo policies let anyone with your project's anon (public) key
-- read the tables and update work items. That is fine for mock data only.
-- A real product would require sign-in and limit each manager to their own team.

drop table if exists item_activity;
drop table if exists work_items;
drop table if exists team_members;

create table team_members (
  id    text primary key,
  name  text not null,
  role  text,
  color text
);

create table work_items (
  id             integer primary key,
  title          text not null,
  description    text,
  source         text not null check (source in ('slack','jira','github','email')),
  ref            text,
  priority       integer not null check (priority between 0 and 3), -- 0 Critical, 1 High, 2 Medium, 3 Low
  status         text not null check (status in ('open','in_progress','blocked','done')),
  assignee       text references team_members(id),
  blocked_reason text,
  created_at     timestamptz not null default now(),
  done_at        timestamptz,
  snoozed_until  timestamptz
);

create table item_activity (
  id      uuid primary key default gen_random_uuid(),
  item_id integer not null references work_items(id) on delete cascade,
  text    text not null,
  at      timestamptz not null default now()
);

-- Row level security with open demo policies
alter table team_members  enable row level security;
alter table work_items    enable row level security;
alter table item_activity enable row level security;

create policy "demo read team"      on team_members  for select to anon using (true);
create policy "demo read items"     on work_items    for select to anon using (true);
create policy "demo update items"   on work_items    for update to anon using (true) with check (true);
create policy "demo read activity"  on item_activity for select to anon using (true);
create policy "demo add activity"   on item_activity for insert to anon with check (true);

grant select on team_members to anon;
grant select, update on work_items to anon;
grant select, insert on item_activity to anon;

-- Team members
insert into team_members (id, name, role, color) values
  ('priya', 'Priya Sharma', 'Backend engineer', '#2f6fde'),
  ('arjun', 'Arjun Mehta', 'Frontend engineer', '#0b8f8f'),
  ('sara', 'Sara Kim', 'Product designer', '#a04bc4'),
  ('daniel', 'Daniel Okoye', 'DevOps engineer', '#c2410c'),
  ('meera', 'Meera Iyer', 'QA lead', '#15803d'),
  ('lucas', 'Lucas Ferreira', 'Mobile engineer', '#b45309');

-- Work items (times are relative to when you run this, so the demo looks like today)
insert into work_items (id, title, description, source, ref, priority, status, assignee, blocked_reason, created_at, done_at) values
  (1, 'Checkout fails for EU cards after payment gateway update', 'Since this morning''s gateway update, about 8% of EU card payments fail with error 3DS_TIMEOUT. Revenue impact is roughly 40 orders per hour.', 'jira', 'PAY-412', 0, 'blocked', 'priya', 'Waiting on a reply from the payment provider''s support team', now() - interval '95 minutes', null),
  (2, 'Customers report login timeouts on the mobile app', 'Support posted 12 tickets in the last hour. Users on iOS 18 see a spinner and then ''Session expired''. Possibly linked to the auth token change shipped yesterday.', 'slack', '#incidents', 0, 'open', 'lucas', null, now() - interval '40 minutes', null),
  (3, 'Fix race condition in order sync worker', 'Pull request is ready for review. Two approvals are needed before it can merge. Fixes duplicate orders seen in the warehouse system.', 'github', 'PR #1287', 1, 'in_progress', 'daniel', null, now() - interval '180 minutes', null),
  (4, 'Acme Corp asks for a revised Q1 delivery timeline', 'Acme''s program manager wants an updated delivery plan for the reporting module by Monday, including risks and a new date for the beta.', 'email', 'From: Acme Corp', 1, 'open', null, null, now() - interval '120 minutes', null),
  (5, 'New onboarding flow: final design sign-off', 'Designs are complete in Figma. Engineering can start once the copy is final.', 'jira', 'WEB-233', 2, 'blocked', 'sara', 'Needs final copy from the marketing team', now() - interval '300 minutes', null),
  (6, 'CI pipeline failing on main: flaky integration test', 'The checkout integration test fails about 1 run in 3. Three teams cannot merge until main is green.', 'github', 'main / CI', 1, 'open', 'daniel', null, now() - interval '60 minutes', null),
  (7, 'Regression suite: 14 failures on release 4.2 candidate', 'Meera is triaging the failures. 9 look like test data issues, 5 may be real bugs in search and filters.', 'slack', 'DM from Meera', 1, 'in_progress', 'meera', null, now() - interval '150 minutes', null),
  (8, 'Security audit: rotate production API keys by Friday', 'The quarterly audit requires all production API keys older than 90 days to be rotated before Friday 6 PM.', 'email', 'From: Security team', 1, 'open', 'daniel', null, now() - interval '420 minutes', null),
  (9, 'Push notifications not delivered on Android 15', 'Notifications work on Android 14 and below. The fix needs a higher sending quota from the notification service.', 'jira', 'MOB-98', 1, 'blocked', 'lucas', 'Waiting for the quota increase to be approved', now() - interval '500 minutes', null),
  (10, 'Add dark mode toggle to settings', 'Small UI change. Needs one review.', 'github', 'PR #1290', 3, 'open', 'arjun', null, now() - interval '240 minutes', null),
  (11, 'PM asks: can the new search ship in sprint 24?', 'The product manager needs a yes or no by tomorrow''s planning meeting, with a rough estimate.', 'slack', '#product', 2, 'open', null, null, now() - interval '90 minutes', null),
  (12, 'Dashboard loads slowly (over 6 seconds) for large accounts', 'Accounts with more than 10,000 records see slow loads. Arjun is adding pagination and caching.', 'jira', 'WEB-240', 1, 'in_progress', 'arjun', null, now() - interval '1500 minutes', null),
  (13, 'Approve the vendor invoice for design tools', 'Finance needs a manager approval for the annual design tool licences.', 'email', 'From: Finance', 3, 'open', null, null, now() - interval '200 minutes', null),
  (14, 'Write the test plan for the payments refactor', 'The test plan should cover refunds, partial payments and currency conversion.', 'jira', 'QA-55', 2, 'open', 'meera', null, now() - interval '2000 minutes', null),
  (15, 'Critical security vulnerability in a frontend dependency', 'Dependabot flagged a critical vulnerability in a utility library used by the web app. A patched version is available.', 'github', 'Dependabot', 0, 'open', 'arjun', null, now() - interval '30 minutes', null),
  (16, 'Sara is out tomorrow: design review needs a new owner', 'The pricing page design review is booked for tomorrow at 11 AM. Someone needs to run it or it should be moved.', 'slack', '#design', 2, 'open', null, null, now() - interval '75 minutes', null),
  (17, 'Refund webhook creates duplicate entries', 'Duplicate refund rows appear in the ledger when the webhook retries.', 'jira', 'PAY-418', 1, 'blocked', 'priya', 'Waiting for the PAY-412 fix to be deployed first', now() - interval '260 minutes', null),
  (18, 'Upgrade the mobile framework to the latest version', 'Merged. All mobile tests pass.', 'github', 'PR #1281', 2, 'done', 'lucas', null, now() - interval '900 minutes', now() - interval '100 minutes'),
  (19, 'Fix broken password reset link', 'Deployed to production this morning.', 'jira', 'WEB-229', 1, 'done', 'arjun', null, now() - interval '1300 minutes', now() - interval '210 minutes'),
  (20, 'Post the weekly release notes', 'Release notes for 4.1.3 posted in #releases.', 'slack', '#releases', 3, 'done', 'meera', null, now() - interval '600 minutes', now() - interval '60 minutes'),
  (21, 'Design QA for the pricing page', 'All design issues fixed and approved.', 'jira', 'WEB-231', 2, 'done', 'sara', null, now() - interval '1700 minutes', now() - interval '160 minutes'),
  (22, 'Customer escalation: BigRetail can''t export reports', 'BigRetail''s admin says CSV export returns an empty file. They have a board meeting on Thursday and need the data.', 'email', 'From: BigRetail', 1, 'open', 'arjun', null, now() - interval '50 minutes', null),
  (23, 'Database backup job missed last night''s run', 'The nightly backup did not run. Daniel is running a manual backup and checking the scheduler.', 'jira', 'OPS-77', 0, 'in_progress', 'daniel', null, now() - interval '210 minutes', null),
  (24, 'Feedback needed on the new icon set', 'Sara shared 24 new icons and wants feedback by end of week.', 'slack', '#design', 3, 'open', 'sara', null, now() - interval '330 minutes', null),
  (25, 'Review requested: API rate limiter', 'New rate limiter for the public API. Priya asked for a review from the manager.', 'github', 'PR #1293', 2, 'open', 'priya', null, now() - interval '25 minutes', null);

-- Check it worked: this should return 25
select count(*) as work_items from work_items;

select id, title, source, priority, status, assignee
from work_items
order by priority, created_at desc;

select w.title, t.name as person, w.blocked_reason
from work_items w
join team_members t on t.id = w.assignee
where w.status = 'blocked';

select status, count(*) as items
from work_items
group by status;

select title, source, priority, status
from work_items
where priority <= 1 and status <> 'done'
order by priority;

select title, source, priority, status
from work_items
where priority <= 1 and status <> 'done'
order by priority;
