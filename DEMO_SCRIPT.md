# Demo script — Narrative Rotation Board (≤ 3 min)

Total: ~2 min 30 s. Record the screen at http://localhost:3000 (or the
deployed link) with voiceover. No wallet, no key, no login needed.

## 0:00–0:20 — The question
"This board answers one question: which Solana narratives are gaining
market share right now — AI, DePIN, Meme, RWA — and what's actually
launching?" Show the auto note at the top; read its first line aloud.

## 0:20–1:00 — Sectors
Scroll the sector table. Point at the strongest and weakest 24h movers
and at Solana Meme vs Meme. Say: "Shares are of the tracked total, and
the board says up front that categories overlap, so they don't sum to
100%. Unknown is shown as unknown, never as zero."

## 1:00–1:40 — Trending pools + launches
Trending pools: "Top 10 Solana pools by 24h volume, live from
GeckoTerminal." New launches: "The latest 40 Solana pools, broken down
by launchpad — pump-fun on top — with median volume and how many have
traded already."

## 1:40–2:20 — How it works
Show the terminal: `npm test` (5/5) and `node scripts/smoke.mjs`
(SMOKE PASS). Say: "Zero dependencies, Node 18+. Data is CoinGecko
categories plus GeckoTerminal, no key needed. Every refresh appends a
snapshot, so the 'since last snapshot' column fills in over days."

## 2:20–2:30 — Honest limit
"One thing it does not claim: a 7/30-day launchpad survival rate. That
needs cohorts tracked over days, and the snapshot store is only just
starting to accumulate them — so the board shows the launch flow
instead of a survival number it hasn't measured yet."
