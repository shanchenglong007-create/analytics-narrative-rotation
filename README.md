# Solana Narrative Rotation Board

Which Solana narratives are gaining — and losing — market share, from live
CoinGecko data. Built for the Superteam Earn **Long Tail: Analytics, Data &
Media with Coingecko Data** hackathon (1–15 Dec 2026).

- **Live demo:** https://haru-node.duckdns.org:10445/ (deployed
  2026-12-06 on the Japan server, systemd `analytics-rotation.service`,
  inner port 3101, outer TLS 10445; verified live 10/10 sectors —
  see "Deployment" below).

- **Narrative sectors:** market cap, share of the tracked total, and 24h
  change for 10 sectors — AI, AI Agents, DePIN, DeFi, Meme, Solana Meme,
  Gaming, RWA, Payments, Tokenized Treasuries — ranked strongest to weakest.
- **Auto-written note:** a short plain-language summary generated from the
  numbers only (strongest/weakest narrative, Solana Meme vs Meme, top
  trending pool, launch flow). No LLM, no invented figures.
- **Trending Solana pools:** top 10 by 24h volume (GeckoTerminal).
- **New launches:** the latest 40 Solana pools, with launchpad breakdown
  (pump-fun, Raydium, …), median 24h volume, and how many already traded.
- **Snapshot history:** every refresh appends sector market caps to
  `data/snapshots.jsonl`, so a "since last snapshot" column appears from
  the second run onwards. The first run honestly says "baseline".

## Screenshots

Captured 2026-12-06 05:21 UTC from the live demo (1280px wide, real data
as of 2026-12-05T21:18:15Z — AI $14.22B, Meme −13.44% 24h, top pool
ZEC / SOL $26.84M 24h volume, 40 new pools, top launchpad pump-fun):

- `screenshots/01-top.png` — title + auto note + start of sectors
- `screenshots/02-sectors.png` — narrative sectors table
- `screenshots/03-trending.png` — trending Solana pools
- `screenshots/04-launches.png` — new-launch flow
- `screenshots/05-sources.png` — sources + disclaimer

Demo video: `demo.mp4` (150 s, 1280×720, h264, built from the 5
screenshots above with `scripts/make-video.sh`; captions name the
numbers visible in the frames). YouTube link goes here after upload
(Unlisted, ≤ 3 min).

## Deployment

Live at https://haru-node.duckdns.org:10445/ — Japan server
(82.22.26.163), `/opt/analytics-rotation`, systemd
`analytics-rotation.service` (`/opt/node20/bin/node server.js`,
`PORT=3101`), nginx `conf.d/analytics-rotation.conf` on outer TLS
10445 reusing the haru-node.duckdns.org Let's Encrypt cert.
10444 (pre-swap), 10443 (crypto-live) and 443 (stream/ssl_preread)
were not touched; conf.d was backed up before the change and
`nginx -t` passed before reload.

One deployment gotcha, found live 2026-12-06: the server's
`fetch()` to CoinGecko kept returning 429 while the same calls from
the same machine via curl on IPv4 returned 200 — the machine's IPv6
egress is rate-limited by CoinGecko (curl `-6`: 429 every time;
curl `-4`: 200 every time). Fix: the service runs with
`NODE_OPTIONS=--dns-result-order=ipv4first`, which forces IPv4
first. Verified after the fix: `/api/rotation` returns 10/10 live
sectors (AI $14.17B, −10.19% 24h; Tokenized Treasuries strongest,
+1.11%; Meme weakest, −13.68%), 10 trending pools, 40 new pools,
top launchpad pump-fun, all three sources ok.

## Setup

Requires Node.js >= 18. No dependencies, no build step.

```bash
cp .env.example .env   # optional — the board works with no key at all
npm start              # http://localhost:3000
```

Open http://localhost:3000. The server caches upstream responses for
5 minutes (`CACHE_TTL_MS`).

## Tests

```bash
npm test          # 5 unit tests, all passing
node scripts/smoke.mjs   # boots the server, hits /api/health + /api/rotation with live data
```

## How Coingecko API is used

- **CoinGecko API v3 `/coins/categories`** (no key required): market cap
  and 24h market-cap change for each narrative sector. A
  `COINGECKO_API_KEY` (demo or Pro, via `COINGECKO_API_BASE`) only raises
  rate limits; the endpoint and the data are the same.
- **GeckoTerminal API** (CoinGecko's onchain/DEX data service, no key):
  `networks/solana/trending_pools` and `networks/solana/new_pools`
  (pages 1–2) for live Solana pool volume, liquidity, price change, and
  launchpad (`relationships.dex.data.id`).

All three calls were live-verified from the build machine on 2026-12-03
(HTTP 200, real numbers) and again from the deployed Japan server on
2026-12-06 (10/10 sectors live, AI $14.17B, −10.19% 24h; 10 trending
pools; 40 new pools, top launchpad pump-fun). If an upstream fails,
that section shows "unknown" — nothing is ever filled in with
made-up numbers. Note: on the Japan server the calls must go over
IPv4 — see "Deployment" (IPv6 egress is rate-limited by CoinGecko).

## How Solana is used

The product is entirely about Solana onchain data: every pool shown is a
Solana DEX pool (GeckoTerminal `networks/solana`), every launchpad is a
Solana launchpad, and the Solana Meme sector is tracked separately from
the wider Meme sector. No wallet connection, no transaction, no funds.

## Data honesty notes

- **Categories overlap** (AI Agents is a subset of AI, Solana Meme a
  subset of Meme), so sector shares are indicative and do not sum to 100%.
  The UI and the API response both say so.
- **New-launch figures are a flow snapshot, not a survival rate.** A
  7/30-day launchpad survival rate needs cohorts tracked over days; the
  snapshot store is accumulating them, but this build does not claim a
  survival number it has not yet measured.
- **Null means unknown, never zero.** A missing market cap, reserve, or
  24h change is displayed as "unknown" and excluded from medians and
  rankings (a `Number(null) === 0` bug that would have dragged medians
  down was caught by the unit tests and fixed).
- GeckoTerminal's `reserve_in_usd` is not reported for many brand-new
  pools; the board reports how many of the 40 pools had a reserve
  (`reserveReportedFor`) instead of assuming the rest are zero.

## Files

- `server.js` — zero-dependency Node server, serves the UI + `/api/rotation`.
- `lib/rotation.js` — pure logic: sector picking, ranking, note writer,
  pool normalisation, launch stats.
- `public/` — single-page UI (`index.html`, `app.js`, `styles.css`).
- `test/rotation.test.js` — unit tests. `scripts/smoke.mjs` — live smoke test.
- `data/snapshots.jsonl` — local snapshot history (git-ignored, created on first run).

Market data powered by CoinGecko. Solana pool data powered by
GeckoTerminal. Not financial advice.
