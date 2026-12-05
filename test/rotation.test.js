import test from 'node:test';
import assert from 'node:assert/strict';
import { pickSectors, rankByChange, writeNote, launchStats, normalisePool, median, fmtUsd } from '../lib/rotation.js';

const cats = [
  { id: 'artificial-intelligence', name: 'AI', market_cap: 100, market_cap_change_24h: 5, top_3_coins_id: ['a'] },
  { id: 'ai-agents', name: 'AI Agents', market_cap: 50, market_cap_change_24h: -2, top_3_coins_id: [] },
  { id: 'solana-ecosystem', name: 'Solana Ecosystem', market_cap: null, market_cap_change_24h: null, top_3_coins_id: [] },
];

test('pickSectors keeps all tracked rows, null stays unknown (never 0)', () => {
  const s = pickSectors(cats);
  assert.equal(s.rows.length, 10);
  const ai = s.rows.find((r) => r.id === 'artificial-intelligence');
  assert.equal(ai.marketCapUsd, 100);
  assert.equal(ai.sharePct, (100 / 150) * 100);
  const missing = s.rows.find((r) => r.id === 'depin');
  assert.equal(missing.marketCapUsd, null);
  assert.equal(missing.sharePct, null);
});

test('rankByChange orders known first, unknowns unranked', () => {
  const s = pickSectors(cats);
  const { ranked, unknown } = rankByChange(s.rows);
  assert.equal(ranked[0].id, 'artificial-intelligence');
  assert.equal(ranked[ranked.length - 1].id, 'ai-agents');
  assert.ok(unknown.some((r) => r.id === 'depin'));
});

test('writeNote only asserts what the numbers support', () => {
  const s = pickSectors(cats);
  const note = writeNote(s, null, null);
  assert.match(note, /Strongest tracked narrative/);
  assert.match(note, /Weakest: AI Agents/);
  assert.doesNotMatch(note, /DePIN/); // unknown sector must not appear in claims
  const empty = writeNote(pickSectors([]), null, null);
  assert.match(empty, /Not enough sector data/);
});

test('launchStats: median, trades, dex breakdown, null reserves excluded', () => {
  const pools = [
    { attributes: { name: 'A / SOL', pool_created_at: '2026-12-03T00:00:00Z', volume_usd: { h24: '100' }, reserve_in_usd: '1000', transactions: { h24: { buys: 2, sells: 1 } }, price_change_percentage: { h24: '1' } }, relationships: { dex: { data: { id: 'pump-fun' } } } },
    { attributes: { name: 'B / SOL', pool_created_at: '2026-12-03T01:00:00Z', volume_usd: { h24: '300' }, reserve_in_usd: null, transactions: { h24: { buys: 0, sells: 0 } }, price_change_percentage: { h24: '-1' } }, relationships: { dex: { data: { id: 'pump-fun' } } } },
    { attributes: { name: 'C / SOL', pool_created_at: '2026-12-03T02:00:00Z', volume_usd: { h24: '200' }, reserve_in_usd: '500', transactions: { h24: { buys: 5, sells: 0 } }, price_change_percentage: { h24: '0' } }, relationships: { dex: { data: { id: 'raydium' } } } },
  ];
  const st = launchStats(pools);
  assert.equal(st.count, 3);
  assert.equal(st.withTrades, 2);
  assert.equal(st.medianVolume24hUsd, 200);
  assert.equal(st.medianReserveUsd, 750); // median of [1000, 500], null excluded
  assert.equal(st.reserveReportedFor, 2);
  assert.equal(st.topDex, 'pump-fun');
  assert.equal(normalisePool(pools[0]).trades24h, 3);
});

test('median and fmtUsd handle null/empty', () => {
  assert.equal(median([]), null);
  assert.equal(median([null, null]), null);
  assert.equal(fmtUsd(null), 'unknown');
  assert.equal(fmtUsd(1.5e9), '$1.50B');
});
