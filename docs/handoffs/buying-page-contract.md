# Buying check-in page (step 2): the data contract

The page is `profit/v6/pages/checkin` (Agency > Buying check-in, owner, the new look only). The worker is
`account-health/worker` (`GET /api/buying-checkin`). Step 1 (PR 625) made one calls engine
(`src/buyingcalls.js`); this step rebuilds the page on it, in the order of mock v9.

**Who and why:** Cole and 1 to 2 buyers open this per brand each morning and at 2pm. In a few minutes they decide
what to raise, cut, turn off or fix, and tap Yes. They must be able to check a call against its numbers, and go
deeper only when they want to.

**Page order:** MER strip > "N campaigns need a call" + the account list > Launching > Creative > Channels >
What changed > How past calls turned out > Tests (only when one is running; none exist yet, so no section).

Rules for every string: plain words, American English, no em dashes, buyer terms (CPA, CAC, CTR, CVR, ATC, MER).
Count is "sales", dollars are "revenue". Money is whole dollars. A number that was not read is `null`, never 0.
Nothing here writes to Meta by itself: a write happens only when the person taps a Yes.

## 1. `GET /api/buying-checkin?act=<brand>&slot=<ymd:am|pm>` (the calls half; existing answer plus these keys)

Existing keys stay as they are (`part, asOf, today, slot, act_id, name, window, hero, moves, calls, mer, notes, hold,
decisions, rules, errors`). New keys:

```js
store: {                       // the MER strip, yesterday
  day: '2026-12-10',
  label: 'MER with Amazon',    // 'Store MER' when the brand counts the online store only
  channels: ['Online store', 'Amazon'],
  floor: 2.5,                  // the MER floor, or null
  y:  { mer, spend, revenue, orders, new_customers, cac },   // on the brand's own channels
  d3: { mer }, d7: { mer },
  online: { y, d3, d7 } | null // online store only MER, when the brand counts more channels
},
goal: { measure: 'roas'|'cpa'|'ncpa', goal: 2.0, says: 'ROAS 2.00x on Meta', cpa_line: 44 },  // cpa_line colors every CPA
account: {
  need: 3, total: 4,
  line: 'Raise Holiday, fix the Lizard ads, reset creator budgets.',   // what the calls are, in plain words
  adds: 312,                   // dollars a day all the Yes writes add (negative when they take money out); null when none
  campaigns: [{                // every live sales campaign, needs-a-call first, then by spend
    id, name, meta_act: 'act_123',      // meta_act for the Ads Manager link
    type: 'CBO'|'ABO',
    meta: 'ABO, 3 ad sets, 6 days old', // one grey line
    age_days: 6, is_new: true,          // is_new: under 14 days old or a named drop
    budget: 1490,                       // CBO: the campaign's; ABO: the sum of its live ad sets; null when unknown
    y:  { spend, sales, cpa, thin },    // thin = spend under 2x the cpa_line in that window: show the CPA grey
    d3: { spend, sales, cpa, thin }, d7: { spend, sales, cpa, thin },
    pill: { tone: 'good'|'look'|'bad'|'quiet', text: 'Raise'|'Fix the ads'|'Your call'|'Cut'|'Nothing to do'|'No data'|'Too little spend' },
    need: true,
    call: { ...engine call } | null,    // see "The engine call" below
    none: 'Nothing to do. All 3 ad sets are at goal.',   // the one grey line when there is no call ('No data' rows say why in red)
    changed: { who: 'Justin', via: 'Ads Manager'|'Locus', at: ISO, hours_ago: 18, text: 'budget $650 to $780' } | null,  // newest budget or status change on this campaign or its ad sets in the last 48 hours
    changes_2d: 3,                      // how many such changes in 48 hours (3+ is flagged on the page)
    sets: [{ id, name, budget, y, d3, d7, pill, changed }]   // its live ad sets, same windows
  }]
}
```

### The engine call (already built, `buyingcalls.js`)

```js
{ id: 'call:<campaign id>', kind: 'raise'|'move'|'fix'|'restructure'|'cut'|'off'|'none',
  campaign: { id, name, type, budget },
  line: 'Raise 3 ad sets 20%: $1,490 to $1,785',     // the one line with dollars
  why: '...', risk: '...'|null,
  writes: [{ kind: 'budget'|'pause', level: 'campaign'|'adset'|'ad', object: '<id>', name, from, to, big, spent_today, note, suggest }],
  yes: true|false,                // false: nothing to apply, or held (see held / wait)
  yes_label: 'Yes, all 3',
  your_call: true|false,          // true: store MER is under the floor, or judgment needed. The pill says "Your call"
  basis, mer, reads: { y, d3, d7 }, cards: [456, 457], link: { text: 'Open the 2 briefs', cards: [...] } | null,
  held: '...'|null, wait: '...'|null, nodata, thin }
```

New in step 2: `writes[].note` (one short reason for that line, for example "CPA $26, 7 days" or "This one is a
cut"), `writes[].suggest` (true = a suggestion: it takes its own Yes and is never part of "Yes, all").

What the page does with a call:
- Only a real Meta write is an orange Yes. Each write is its own line (name, old to new, note) with its own Yes;
  "Yes, all N" is the shortcut and skips `suggest` writes. A link is a plain button. A call with nothing to apply
  gets "Got it".
- A raise carries "How much": +20% / +30% / +50% and a "Your %" box; the lines, the headline and the Yes labels
  rewrite themselves (`to = round to $5 of from * (1 + pct)`). Over 50% in one step asks twice (`big`).
- A budget Yes = `meta.check` (dry) then `meta.write`, then `checkin.decide` with `move_id = 'w:budget:<object>'`
  (pause: `'w:pause:<object>'`). After a tap the button reads "Applied. Undo". No = a reason kept with the call
  (`checkin.decide`, decision 'no', `move_id = call.id`).
- In the afternoon a raise waits (`wait`), and a cut never goes under today's spend (`spent_today`).

## 2. `GET /api/buying-checkin?act=&part=camp&id=<campaign id>` (opens under "See why")

```js
{ part: 'camp', act_id, id, name, type, first_day: '2026-12-05', age_days: 6, goal_cpa: 44,
  scope: 'Whole campaign',
  days: [{ date, spend, sales, revenue, cpa, cpm, freq, ctr, atc_rate, co_rate, cvr }],   // its whole life, 60 days at most; a rate with no base is null
  marks: [{ date, who, via, text }],            // Change Log entries on it or its ad sets, pinned on their day
  steps: [{ key: 'spend'|'cpm'|'freq'|'ctr'|'atc'|'co'|'cvr'|'cpa', label, unit: 'money'|'money2'|'x'|'pct'|'pct2'|'num2',
            y, recent, all,                     // yesterday, last 7 days (last 3 when under a week old), its whole life
            recent_label: 'Last 3'|'7 days', all_label: 'All 6 days',
            status: { tone: 'good'|'look'|'bad'|'quiet', text: 'Flat'|'Fading'|'Jumped'|'Under goal'|... },
            used: true }],                      // used = the call leaned on this step
  proof: [{ text, value }],                     // the reasons, never a number the row already shows
  risk: 'One ad, 291 B, takes over 90% of the Video spend' | null,
  ads: { total: 68, days: 6,
         line: '6 ads hold 83% of the spend or carry a flag.',
         rest: '62 more ads share 17% of the spend.',
         top: [{ id, name, adset, adset_id, flag: { tone, text } | null,   // 'Most of the spend', 'Mostly last click', 'Spend jumped yesterday', 'No sales yet', 'Too early'
                 spend, spend_y, sales, cpa, first, last, meta }],          // first / last = Triple Whale first and last click sales, meta = Meta's own count
         all: [{ id, name, adset, status, spend, sales, cpa }] },
  notes: ['ATC and checkout rate come from Meta.'], errors: [] }
```

## 3. `GET /api/buying-checkin?act=&part=changes&days=3` (What changed)

```js
{ part: 'changes', act_id, from: '2026-12-08',
  rows: [{ at: ISO, who: 'Cole', via: 'Locus'|'Ads Manager', object: 'Holiday | Video', level: 'adset', campaign: 'Holiday 2026',
           what: 'budget'|'status'|'launch'|'other', from: '$650', to: '$780', money: 130,     // money = dollars a day moved, for the sort
           after: 'Yesterday: $774 spent, 22 sales, CPA $35' | null,
           flag: { tone: 'look', text: '3 changes in 2 days' } | null }],   // biggest first; one row per object and change
  more: '13 smaller changes: 4 Cutoff ads and 2 creator ads launched' | null, errors: [] }
```

## 4. `GET /api/buying-checkin?act=&part=score` (How past calls turned out)

Every Yes taken on this page with a Meta write (`p_checkin_decision` rows with a `write_id`, last 30 days), read
against the same object's CPA before and after.

```js
{ part: 'score', act_id, line: 'Right on 3 of the last 4 that can be read.' | 'No past calls to read yet.',
  items: [{ at: '2026-12-08', result: 'worked'|'did_not'|'too_early'|'undone',
            text: 'Dec 8: raised Caleb Griffin $9 to $11', proof: 'CPA $26 over 7 days, goal $47' }], errors: [] }
```

## 5. `GET /api/buying-checkin?act=&part=channels` (Channels, yesterday)

```js
{ part: 'channels', act_id, day,
  channels: [{ key: 'meta'|'google'|'tiktok'|'amazon'|'email'|..., name: 'Meta',
               source: 'Triple Whale last click', can: 'Calls and changes happen here',
               on: true,                         // true on the channel this page acts on
               cells: [{ label: 'Spend'|'Sales'|'Revenue'|'CPA'|'Campaigns'|'Flows', value, unit: 'money'|'int' }] }],   // always four cells
  errors: [] }
```
A channel shows only when the brand spent or sold there yesterday.

## 6. `GET /api/buying-checkin?act=&part=launch` (Launching and Creative; `src/buyinglaunch.js`)

```js
{ part: 'launch', act_id, today,
  line: 'Nothing is ready to launch today. 2 batches are late. 5 have no launch date.',
  days: [{ date, label: 'Fri 11', today: true, items: ['454, 455, 456, 458 due from the makers'] }],   // 7 days from today
  rows: [{ id: '<card id>', n: 448, name: '448 Christmas videos', sub: '6 ads, William',
           stage: 'Brief'|'Making'|'Review'|'Ready'|'Scheduled',
           due: '2026-12-08', late: true,          // the maker's date
           launch_on: '2026-12-17' | null,
           goes: { campaign_id, adset_id, text: 'Holiday › Video' } | null,
           can_launch: true }],                   // Ready rows only
  targets: [{ campaign_id, campaign, adset_id, adset, text }],   // the live ad sets a card can go to
  creative: {
    winners: [{ key: 'win:<ad id>', ad_id, name, where: 'Holiday | Stills', line: 'Spend jumped to $224 yesterday. 8 sales in 6 days, CPA $35',
                state: 'In brief, due today' | null, card: 456 | null }],
    fresh:   [{ key: 'fresh:<campaign or ad set id>', level, id, name, line: 'CPA $119 over 3 days against a $47 goal',
                state: '456 and 457 are in brief, due today and Dec 12' | null, cards: [456, 457] }] },
  errors: [] }
```

Writes (owner, both return `{ ok: true, ... }` or `{ error }`):
- `POST /api/buying-checkin/launch { act, card, launch_on?: 'YYYY-MM-DD'|null, campaign_id?, adset_id? }` sets a
  card's launch date and / or where it goes.
- `POST /api/buying-checkin/brief { act, key, answer: 'make'|'no' }` answers a Creative row once: `make` starts a
  brief card linked to that ad or campaign and returns `{ ok, card, state }`; `no` keeps it quiet.

Events, not a timer: a Creative row shows once, when it happens. After an answer it shows its state and no button.
It comes back only if its brief dies or the ad breaks out again after 14 days.

## Not built in this step (say so on nothing; just leave them out)

Tests (the section shows only when one is running, and none can be started yet), "Add to the client update",
the moving hero background, launching into Meta from the check-in (a Ready row links to the card's own launch).
