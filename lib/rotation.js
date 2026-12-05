// Narrative Rotation Board — pure logic, no I/O, no dependencies.
// Every function treats a missing number as "unknown" (null), never as 0:
// a null market cap must not become a 0% share or a fake rank.
export const TRACKED = [
  { id: 'artificial-intelligence', label: 'AI' },
  { id: 'ai-agents', label: 'AI Agents' },
  { id: 'depin', label: 'DePIN' },
  { id: 'decentralized-finance-defi', label: 'DeFi' },
  { id: 'meme-token', label: 'Meme' },
  { id: 'solana-meme-coins', label: 'Solana Meme' },
  { id: 'gaming', label: 'Gaming (GameFi)' },
  { id: 'real-world-assets-rwa', label: 'RWA' },
  { id: 'payment-solutions', label: 'Payments' },
  { id: 'tokenized-treasuries', label: 'Tokenized Treasuries' },
];

export function num(v) {
  // Number(null) is 0 and Number('') is 0 — both must stay "unknown",
  // never become a real zero that drags medians and shares down.
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function median(values) {
  const xs = values.filter((v) => v != null).sort((a, b) => a - b);
  if (!xs.length) return null;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}

// Pick the tracked sectors out of a CoinGecko /coins/categories payload.
// Returns one row per tracked sector, in TRACKED order; a sector the API
// did not return (or returned with a null market cap) stays in the table
// with marketCapUsd null = unknown, so the board never silently drops it.
export function pickSectors(categories) {
  const byId = new Map((categories || []).map((c) => [c.id, c]));
  const rows = TRACKED.map((t) => {
    const c = byId.get(t.id) || null;
    return {
      id: t.id,
      label: t.label,
      marketCapUsd: c ? num(c.market_cap) : null,
      change24hPct: c ? num(c.market_cap_change_24h) : null,
      top3: Array.isArray(c?.top_3_coins_id) ? c.top_3_coins_id : [],
    };
  });
  // Share of the tracked total. Categories overlap (AI Agents is a subset
  // of AI, Solana Meme a subset of Meme), so shares are indicative and do
  // NOT sum to 100% — the UI and README say so.
  const total = rows.reduce((s, r) => s + (r.marketCapUsd || 0), 0);
  for (const r of rows) r.sharePct = r.marketCapUsd != null && total > 0 ? (r.marketCapUsd / total) * 100 : null;
  return { rows, trackedTotalUsd: total > 0 ? total : null };
}

// Rank sectors by 24h market-cap change. Unknowns go last, unranked.
export function rankByChange(rows) {
  const known = rows.filter((r) => r.change24hPct != null).sort((a, b) => b.change24hPct - a.change24hPct);
  const unknown = rows.filter((r) => r.change24hPct == null);
  return { ranked: known, unknown };
}

// Auto-written note from the numbers only — template sentences filled
// with measured values. Nothing is asserted about a sector whose numbers
// are unknown; if fewer than two sectors have data, the note says so.
export function writeNote(sectors, trending, launches) {
  const lines = [];
  const { ranked } = rankByChange(sectors.rows);
  if (ranked.length >= 2) {
    const best = ranked[0];
    const worst = ranked[ranked.length - 1];
    lines.push(
      `Strongest tracked narrative over the last 24h: ${best.label} (${fmtPct(best.change24hPct)}). ` +
      `Weakest: ${worst.label} (${fmtPct(worst.change24hPct)}).`,
    );
    const solMeme = sectors.rows.find((r) => r.id === 'solana-meme-coins');
    const meme = sectors.rows.find((r) => r.id === 'meme-token');
    if (solMeme?.change24hPct != null && meme?.change24hPct != null) {
      const diff = solMeme.change24hPct - meme.change24hPct;
      lines.push(
        `Solana Meme ${diff >= 0 ? 'outperformed' : 'lagged'} the wider Meme sector by ${Math.abs(diff).toFixed(2)}pp over 24h ` +
        `(${fmtPct(solMeme.change24hPct)} vs ${fmtPct(meme.change24hPct)}).`,
      );
    }
  } else {
    lines.push('Not enough sector data to rank narratives right now — the CoinGecko categories feed returned no usable 24h changes.');
  }
  if (trending?.length) {
    const top = trending[0];
    lines.push(
      `Most-traded Solana pool right now: ${top.name || 'unknown'} (${fmtUsd(top.volume24hUsd)} 24h volume, ${fmtPct(top.priceChange24hPct)} 24h).`,
    );
  }
  if (launches) {
    lines.push(
      `New Solana pools in the latest GeckoTerminal snapshot: ${launches.count} listed, ` +
      `${launches.withTrades} with at least one trade in the last 24h, median 24h volume ${fmtUsd(launches.medianVolume24hUsd)}. ` +
      `Top launchpad by new pools: ${launches.topDex || 'unknown'}.`,
    );
  }
  lines.push('Not financial advice. Figures are live data as of the timestamp shown; unknown means the feed did not report it.');
  return lines.join('\n');
}

export function fmtPct(v) {
  if (v == null) return 'unknown';
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
}

export function fmtUsd(v) {
  if (v == null) return 'unknown';
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(2)}`;
}

// Normalise one GeckoTerminal pool (trending or new) into the fields the
// board shows. DEX/launchpad lives in relationships.dex.data.id.
export function normalisePool(p) {
  const a = p?.attributes || {};
  const buys = num(a.transactions?.h24?.buys);
  const sells = num(a.transactions?.h24?.sells);
  return {
    address: a.address || null,
    name: a.name || null,
    dex: p?.relationships?.dex?.data?.id || null,
    poolCreatedAt: a.pool_created_at || null,
    priceUsd: num(a.base_token_price_usd),
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: num(a.market_cap_usd),
    reserveUsd: num(a.reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    priceChange24hPct: num(a.price_change_percentage?.h24),
    buys24h: buys,
    sells24h: sells,
    trades24h: buys != null && sells != null ? buys + sells : null,
  };
}

// Launch-flow stats from a GeckoTerminal new_pools snapshot. This is a
// flow snapshot (what launched in the last hours), NOT a 7/30-day survival
// rate — survival needs cohorts tracked over days, which the snapshot store
// (data/snapshots.jsonl) is accumulating for future runs.
export function launchStats(pools) {
  const list = (pools || []).map(normalisePool);
  const withTrades = list.filter((p) => (p.trades24h ?? 0) > 0).length;
  const byDex = {};
  for (const p of list) if (p.dex) byDex[p.dex] = (byDex[p.dex] || 0) + 1;
  const topDex = Object.entries(byDex).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const reserves = list.map((p) => p.reserveUsd).filter((v) => v != null);
  return {
    count: list.length,
    withTrades,
    medianVolume24hUsd: median(list.map((p) => p.volume24hUsd)),
    medianReserveUsd: median(list.map((p) => p.reserveUsd)),
    reserveReportedFor: reserves.length,
    byDex,
    topDex,
    pools: list,
  };
}
