# Tasks + daily check-in v2 (Cole, 2026-12-15)

Audit: https://claude.ai/artifact/XYHLxQqdiXkeY5yapz4aZi. Cole: "whatever needs to happen for this to actually work well, do it."

## The idea in one line
The daily plan IS your Locus task list. Planning = ticking the tasks you will do today (plus typing new ones, which
become tasks). Wrapping up = ticking what got done; the rest roll to the next workday. Tomorrow opens at 12:00am
Central (the Slack board posts then) and you can plan tomorrow from 3pm Central. Agency > Team reads Locus tasks,
not Asana. Slack is the door (the board + buttons), Locus holds it.

## API contract (account-health worker, all team-only, the existing auth)

Existing, unchanged:
- `GET /api/actions?act=all&status=open` -> `{ items: [{id, act_id, text, detail, owner, owner_email, due, kind, status, source, created_at, url, area}], waiting, brands: [{act_id, name}], team: [first names], remind }`
- `POST /api/actions` `{text, owner, due, act, kind:'team', source:'manual'}` -> `{ok, item}`
- `POST /api/actions/done` `{id, done}` -> `{ok, item}`
- `POST /api/actions/edit` `{id, text?, owner?, due?, act?, detail?, status?:'dropped'}` -> `{ok, item}` (`due: ''` clears the date; `status:'dropped'` removes it from every list)

New behavior:
- `POST /api/actions` and `/api/actions/edit`: when the owner is someone other than the person writing, that person
  gets one Slack DM ("Cole gave you a task: ... due Wed, Dec 16", Open in Locus). Answer carries `dm: 'sent'|'skipped'|<error>`.
- Check-in "needs" now get a due date (the next workday).
- `GET /api/mywork/plans?date=YYYY-MM-DD` (date optional, default today Central). Answer as before
  (`{date, weekend, posted, channel, counts, people:[{uid, name, state:'none'|'plan'|'out', plan:{at, via}, items:[text], task_ids:[id], out, wrap:{at, done, of}, need:[text]}], me, on_list}`) plus:
  - `today` (Central date), `tomorrow` (the next workday), `can_plan_tomorrow` (true from 3pm Central, and all weekend)
  - each person row: `task_ids` (the Locus task ids in the plan, same order as `items` where they came from tasks)
- `POST /api/mywork/plan` `{text?, tasks?: [task ids], date?, out?}`:
  - `date` = today (default) or `tomorrow` (the date string; only when `can_plan_tomorrow`, else 400 "You can plan tomorrow from 3pm.")
  - `tasks`: the person's existing Locus task ids picked for that day. Each gets `due` = that day when it has no due date or a later one (a late task keeps its date so it still reads late).
  - `text`: new lines, one per line; each becomes a Locus task for the person due that day (source 'checkin').
  - Plan items = picked tasks' texts then the new lines. At least one of tasks/text, unless `out`.
  - Posting again replaces the plan (no duplicate Slack post: the thread message is edited when it exists).
  - -> `{ok, row}` (the person's row as in /plans)
- `POST /api/mywork/wrap` `{done: [task ids], date?, note?}` -> `{ok, row, rolled: n}`:
  - ticks those tasks done; every other OPEN task in the plan moves to the next workday ("rolled");
  - stores wrap `{at, done, of, via:'locus'}` and posts "Ahsan wrapped up: 4 of 5 done" in the day's thread.

Slack (checkin.js):
- The day board posts at 12:00am Central on workdays (setting `checkinOpenHour`, default 0), not at 5am.
- Plans made in Locus before the board existed (tomorrow's, or before midnight) are posted in the thread when the board goes up.
- The board gets an "Open in Locus" link button next to Post my plan.

## Team workload (GET /api/agency/workload)
Same answer shape as before, but the tasks are Locus tasks (p_action, open), not Asana. Each task:
`{id, name, brand, brand_name, due, url, section:'', late, source:'locus'}`. New per person: `undated: [tasks]`
(open tasks with no date; also counted in `n`). Setting `workloadSource = 'asana'` puts the old Asana read back.
`source: 'locus'|'asana'` on the answer.

## Screens (profit/v6, the new look, Construct rule applies)
- Work > Tasks (pages/my-day): plan from your tasks, plan tomorrow from 3pm, wrap up, edit any task (words, who, date,
  brand, drop), add a task for anyone with a date, Mine / Everyone.
- Agency > Team (pages/team): reads Locus tasks, shows No date work, today's plans with wrap-up, links tasks to Tasks.
