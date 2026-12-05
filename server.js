// Narrative Rotation Board — zero-dependency Node server (Node >= 18).
// Serves the UI and proxies the data APIs so no key ever reaches the browser.
//
// Data flow (all live, nothing fabricated — if an upstream fails, that
// section is reported as "unknown", never filled in with made-up numbers):
//  1. CoinGecko API v3 /coins/categories (no key needed, live-verified
//     2026-12-03): market cap + 24h change per narrative sector.
//     If COINGECKO_API_KEY is set it is sent as x-cg-demo-api-key
//     (or x-cg-pro-api-key when COINGECKO_API_BASE points at pro-api),
//     which only raises rate limits — the endpoint is the same.
//  2. GeckoTerminal API (CoinGecko's onchain/DEX data, no key, live-verified
//     2026-12-03): Solana trending pools + new pools (launch flow).
//  3. Local snapshot store data/snapshots.jsonl: each refresh appends the
//     sectors' market caps, so "change since last snapshot" appears from
//     the second run onwards. The first run honestly reports "baseline".
import http from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickSectors, rankByChange, writeNote, normalisePool, launchStats } from './lib/rotation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'snapshots.jsonl');

// --- tiny .env loader (no dependency) ---
for (const name of ['.env']) {
  const p = path.join(__dirname, name);
  if (!existsSync(p)) continue;
  const text = await readFile(p, 'utf8');
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const PORT = Number(process.env.PORT || 3000);
const CG_KEY = (process.env.COINGECKO_API_KEY || '').trim();
const CG_BASE = (process.env.COINGECKO_API_BASE || 'https://api.coingecko.com/api/v3').replace(/\/$/, '');
const CG_IS_PRO = CG_BASE.includes('pro-api');
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS || 300_000);
const cache = new Map();

async function fetchJson(url, { timeoutMs = 15_000, headers = {} } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* keep null */ }
    return { ok: res.ok, status: res.status, json, text: text.slice(0, 300) };
  } catch (err) {
    return { ok: false, status: 0, json: null, error: String(err?.message || err) };
  } finally {
    clearTimeout(t);
  }
}

async function readLastSnapshot() {
  try {
    const text = await readFile(SNAPSHOT_FILE, 'utf8');
    const lines = text.split('\n').filter(Boolean);
    if (!lines.length) return null;
    return JSON.parse(lines[lines.length - 1]);
  } catch { return null; }
}

async function appendSnapshot(sectors) {
  try {
    await mkdir(DATA_DIR, { recursive: true });
    const caps = {};
    for (const r of sectors.rows) caps[r.id] = { mcap: r.marketCapUsd, change24h: r.change24hPct };
    await appendFile(SNAPSHOT_FILE, JSON.stringify({ at: new Date().toISOString(), sectors: caps }) + '\n');
  } catch { /* snapshot is best-effort; a failed write must not break the board */ }
}

async function buildRotation() {
  const cached = cache.get('rotation');
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;

  const sources = [];
  const cgHeaders = CG_KEY ? (CG_IS_PRO ? { 'x-cg-pro-api-key': CG_KEY } : { 'x-cg-demo-api-key': CG_KEY }) : {};
  const previous = await readLastSnapshot();

  // 1) Narrative sectors.
  const cats = await fetchJson(`${CG_BASE}/coins/categories`, { headers: cgHeaders });
  let sectors = null;
  if (cats.ok && Array.isArray(cats.json)) {
    sectors = pickSectors(cats.json);
    sources.push({ name: 'CoinGecko API v3 /coins/categories' + (CG_KEY ? ' (key)' : ' (no key)'), ok: true });
  } else {
    sources.push({ name: 'CoinGecko API v3 /coins/categories', ok: false, status: cats.status, detail: cats.json?.status?.error_message || cats.error || cats.text || 'no data' });
  }

  // 2) Trending pools + new pools on Solana (GeckoTerminal, no key).
  const [trend, new1, new2] = await Promise.all([
    fetchJson('https://api.geckoterminal.com/api/v2/networks/solana/trending_pools'),
    fetchJson('https://api.geckoterminal.com/api/v2/networks/solana/new_pools?page=1'),
    fetchJson('https://api.geckoterminal.com/api/v2/networks/solana/new_pools?page=2'),
  ]);
  let trending = null;
  if (trend.ok && Array.isArray(trend.json?.data)) {
    trending = trend.json.data.map(normalisePool)
      .sort((a, b) => (b.volume24hUsd || 0) - (a.volume24hUsd || 0)).slice(0, 10);
    sources.push({ name: 'GeckoTerminal trending_pools (Solana, no key)', ok: true });
  } else {
    sources.push({ name: 'GeckoTerminal trending_pools', ok: false, status: trend.status, detail: trend.json?.errors?.[0]?.detail || trend.error || trend.text || 'no data' });
  }
  let launches = null;
  const newPools = [...(new1.json?.data || []), ...(new2.json?.data || [])];
  if ((new1.ok || new2.ok) && newPools.length) {
    launches = launchStats(newPools);
    sources.push({ name: 'GeckoTerminal new_pools pp.1–2 (Solana, no key)', ok: true });
  } else {
    sources.push({ name: 'GeckoTerminal new_pools', ok: false, status: new1.status, detail: new1.json?.errors?.[0]?.detail || new1.error || new1.text || 'no data' });
  }

  // 3) Change since the previous snapshot (if one exists).
  let sinceLastSnapshot = null;
  if (previous && sectors) {
    const prevAt = previous.at || null;
    const rows = sectors.rows.map((r) => {
      const prev = previous.sectors?.[r.id]?.mcap;
      const changePct = (r.marketCapUsd != null && prev != null && prev > 0)
        ? ((r.marketCapUsd - prev) / prev) * 100 : null;
      return { id: r.id, label: r.label, changePct };
    });
    sinceLastSnapshot = { at: prevAt, rows };
  }

  const data = {
    generatedAt: new Date().toISOString(),
    sources,
    sectors: sectors || { rows: [], trackedTotalUsd: null },
    ranking: sectors ? rankByChange(sectors.rows) : { ranked: [], unknown: [] },
    trending,
    launches,
    sinceLastSnapshot,
    snapshotNote: previous
      ? `Compared against the previous snapshot (${previous.at}).`
      : 'Baseline snapshot — this is the first run, so there is no previous snapshot to compare against yet. Re-run later and the "since last snapshot" column fills in.',
    note: sectors ? writeNote(sectors, trending, launches) : 'Sector data unavailable — CoinGecko categories did not return usable data. Nothing was invented to fill the gap.',
    disclaimer: 'Not financial advice. Categories overlap (e.g. AI Agents is a subset of AI), so sector shares are indicative and do not sum to 100%. New-pool figures are a flow snapshot of the latest launches, not a 7/30-day survival rate.',
  };

  if (sectors) await appendSnapshot(sectors);
  cache.set('rotation', { at: Date.now(), data });
  return data;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, coingeckoKeyConfigured: Boolean(CG_KEY) }));
      return;
    }
    if (url.pathname === '/api/rotation') {
      const data = await buildRotation();
      const ok = data.sectors.rows.length > 0 || data.trending || data.launches;
      res.writeHead(ok ? 200 : 502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
      return;
    }
    let file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const filePath = path.normalize(path.join(PUBLIC_DIR, file));
    if (!filePath.startsWith(PUBLIC_DIR) || !existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    const body = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(body);
  } catch (err) {
    if (res.headersSent) { res.end(); return; }
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: String(err?.message || err) }));
  }
});

server.listen(PORT, () => {
  console.log(`Narrative Rotation Board running at http://localhost:${PORT}`);
  console.log(`CoinGecko key configured: ${Boolean(CG_KEY)} (not required — categories work without one)`);
});
