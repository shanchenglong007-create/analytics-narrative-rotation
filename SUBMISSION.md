# Submission pack — Long Tail: Analytics, Data & Media with Coingecko Data

## The bounty picked

- **Title:** Long Tail: Analytics, Data & Media with Coingecko Data
- **Sponsor:** Coingecko (via Superteam Earn)
- **Listing:** https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/
- **Prizes (USDC only for 1st–3rd; the rest is an API plan, not cash):**
  - 1st: $3,000 USDC + 1-year CoinGecko API Lite plan (worth $5,988)
  - 2nd: $2,000 USDC + 1-year CoinGecko API Lite plan (worth $5,988)
  - 3rd: $1,250 USDC + 1-year CoinGecko API Lite plan (worth $5,988)
  - 4th / 5th: 1-year CoinGecko API Analyst plan only, no USDC
- **Deadline:** 15 December 2026, 23:59 UTC (results 22 December 2026).
  Caveat: the Analytics page text fetched on 2026-12-03 does not itself
  show the date fields — the deadline is corroborated by the sibling
  Consumer Apps listing (same hackathon, same dates, verified in the
  pre-swap-check pack) and by secondary coverage (Solana Compass,
  SolanaHub.de, both read 2026-12-03). Re-confirm on the listing page
  before submitting.
- **Submission count for this track:** not published on the listing page
  fetched — **not verified, do not assume it is low**.
- **What to submit (from the listing page, read 2026-12-03):**
  - A link to your live app or demo (a repo link alone counts only if
    there is no UI; this has a UI, so a live link is expected)
  - A public GitHub repo
  - A demo video of up to 3 minutes (YouTube, Loom or X), viewable by
    anyone with the link
  - A README with setup steps and a `.env.example` (no real keys), a
    "How Coingecko API is used" section, a "How Solana is used"
    section, 2–4 screenshots or GIFs, and — for an existing project —
    what was built from 1 Dec onwards (this is a new project, so n/a)
  - CoinGecko API data attributed wherever it is shown
- **Eligibility (from the listing):** open worldwide (subject to
  Superteam Earn terms and CoinGecko regional eligibility); project
  must be built during the hackathon (1–15 Dec); one project, one
  track; CoinGecko API data must be a core part; the project must use
  Solana (onchain data, wallet, signing, payment, or a program).
  Never commit API keys; leaked keys or fabricated results take an
  entry out of the running.
- **Track brief (verbatim substance):** "Turn market data into something
  people read, watch and share: dashboards, research tools, embeddable
  charts, newsletters, automated reports and data stories about Solana.
  The bar is insight. Show what the numbers mean, not just the numbers."
  Judging lens: "is the insight original and accurate, and would people
  share it?" The five listed ideas are **prompts, not requirements** —
  the page says so explicitly.
- **CoinGecko Analyst key:** claim via the access form on the listing
  by **12 Dec 2026, 23:59 UTC** for a free key until 31 Dec. Not done
  here — no form was filled in and no account was logged into. Not
  needed for this build: all three data calls work without a key.

## Why this cut

The listing's idea #1 (launchpad survival study) needs the megafilter
endpoint sorted by pool creation time — an Analyst-plan exclusive
endpoint, i.e. it needs the claimed key — plus 7/30 days of cohorts
before its headline number exists at all. A day-one dashboard would
show "no data yet" for the thing it promises. Idea #2 (narrative
rotation tracker: which Solana sectors gain market share week on week,
with an auto-written note) is demoable today with no-key data:

- CoinGecko `/coins/categories` gives market cap + 24h change per
  sector right now (week-on-week needs history; this build uses 24h
  change plus a local snapshot store so "since last snapshot" accrues
  from the second run).
- GeckoTerminal trending + new pools give the "what's hot / what's
  launching" half of the rotation story, including the launchpad
  breakdown, so idea #1's launchpad angle is present as a flow
  snapshot — honestly labelled, not dressed up as a survival rate.

## What is built (in this folder)

`long-tail-analytics-narrative-rotation/` — "Solana Narrative Rotation
Board", Node.js, zero dependencies:

- `server.js` — serves the UI; `/api/rotation` proxies CoinGecko
  categories + GeckoTerminal trending/new pools; appends snapshots.
- `public/` — single-page UI: auto note, sector table, trending pools,
  new-launch flow, sources.
- `lib/rotation.js` — deterministic logic; unknown is never zero.
- `test/rotation.test.js` — 5 unit tests, all passing.
- `scripts/smoke.mjs` — live smoke test (real upstream data).
- `README.md`, `.env.example`, `DEMO_SCRIPT.md`, this file.
- `Dockerfile` + `render.yaml` prepared for free hosting; deployed
  instead on the Japan server — live at
  https://haru-node.duckdns.org:10445/ (see README "Deployment").

Verified live on 2026-12-03: 10/10 sectors with live market cap
(AI $15.87B, −6.98% 24h; Tokenized Treasuries strongest, +0.38%;
AI Agents weakest, −11.51%); top trending pool STONK/SOL, $10.4M 24h
volume; 40 new pools, 40 with trades, top launchpad pump-fun.
One real bug found and fixed by the tests: `Number(null) === 0`
turned missing reserves into fake zeros.

## What is still missing before submitting

- [ ] **Public GitHub repo** — push this folder to a public repo.
  Status 2026-12-03: not created yet (no remote; see the
  pre-swap-check pack — GitHub App cannot create repos and `gh` is
  not logged in; create at https://github.com/new signed in as
  shanchenglong007@gmail.com, public). No secrets in tracked files.
  Suggested name: `analytics-narrative-rotation`.
- [x] **Live demo link** — DONE 2026-12-06 04:52 CST:
  https://haru-node.duckdns.org:10445/ (Japan server, systemd
  `analytics-rotation.service`, inner 3101, outer TLS 10445).
  Verified live: 10/10 sectors (AI $14.17B, −10.19% 24h), 10 trending
  pools, 40 new pools, top launchpad pump-fun, all three sources ok.
  Deployment gotcha fixed on the server: CoinGecko 429s over IPv6,
  so the service runs with `NODE_OPTIONS=--dns-result-order=ipv4first`
  (see README "Deployment").
- [x] **Demo video ≤ 3 min** — BUILT locally 2026-12-06 05:24 UTC:
      `demo.mp4`, 150.000 s, 1280×720, h264, 25 fps, from the 5 real
      screenshots via `scripts/make-video.sh` (captions checked
      against the frames). Still needs YouTube upload (Unlisted) by
      the main agent — video file is local only.
- [x] **2–4 screenshots / GIFs in the README** — captured
      2026-12-06 05:21 UTC, 5 shots, 1280×900, all verified against
      the live page (10 live sector rows, auto note consistent).
      First capture attempt failed on `page.goto` with
      `networkidle2` timing out; fixed by switching the shot script
      to `domcontentloaded` + the existing live-row guard. Do NOT
      screenshot an "unavailable" board: the script refuses to shoot
      unless 10 live sector rows are on the page.
- [ ] **Re-confirm the deadline on the listing page** before
      submitting (see caveat above).
- [ ] **Submit on Superteam Earn** — not done. Correction to the
      earlier note: hackathon tracks do NOT consume credits (verified
      on the pre-swap-check submission 2026-12-06: credits stayed at
      3). Requires the logged-in account (shanchenglong007@gmail.com);
      X handle for the form: @dnchnglng165214.
