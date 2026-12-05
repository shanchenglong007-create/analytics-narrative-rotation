// Live smoke test: boots the real server on an ephemeral port and checks
// /api/health + /api/rotation against live upstream data.
// Run: node scripts/smoke.mjs   (exits non-zero on any failed assertion)
import { spawn } from 'node:child_process';

const PORT = 3199;
const server = spawn(process.execPath, ['server.js'], {
  cwd: new URL('..', import.meta.url).pathname,
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
server.stdout.on('data', (d) => { out += d; });
server.stderr.on('data', (d) => { out += d; });

const fail = (msg) => { console.error('SMOKE FAIL:', msg); console.error(out); server.kill(); process.exit(1); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  // Wait for the server to listen.
  let up = false;
  for (let i = 0; i < 30; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) { up = true; break; } } catch { /* not up yet */ }
    await sleep(500);
  }
  if (!up) fail('server did not start');

  const health = await (await fetch(`http://127.0.0.1:${PORT}/api/health`)).json();
  if (health.ok !== true) fail('health not ok: ' + JSON.stringify(health));
  console.log('health OK:', JSON.stringify(health));

  const res = await fetch(`http://127.0.0.1:${PORT}/api/rotation`);
  const data = await res.json();
  console.log('rotation HTTP', res.status, '| generatedAt', data.generatedAt);
  if (data.sectors?.rows?.length !== 10) fail('expected 10 sector rows, got ' + data.sectors?.rows?.length);
  const known = data.sectors.rows.filter((r) => r.marketCapUsd != null);
  if (known.length < 5) fail('too few sectors with live market cap: ' + known.length);
  const ai = data.sectors.rows.find((r) => r.id === 'artificial-intelligence');
  if (ai?.marketCapUsd == null || ai?.change24hPct == null) fail('AI sector missing live numbers');
  console.log(`sectors OK: ${known.length}/10 live; AI mcap ${ai.marketCapUsd}, 24h ${ai.change24hPct}%`);
  if (!data.trending?.length) fail('no trending pools');
  const topPool = data.trending[0];
  if (topPool.volume24hUsd == null) fail('top trending pool has no volume');
  console.log(`trending OK: ${data.trending.length} pools; top ${topPool.name} vol ${topPool.volume24hUsd}`);
  if (!data.launches || data.launches.count < 10) fail('too few new pools: ' + JSON.stringify(data.launches?.count));
  console.log(`launches OK: ${data.launches.count} pools, ${data.launches.withTrades} with trades, top launchpad ${data.launches.topDex}`);
  if (typeof data.note !== 'string' || data.note.length < 50) fail('auto note missing/too short');
  console.log('note OK, first line:', data.note.split('\n')[0]);
  const bad = data.sources.filter((s) => !s.ok);
  if (bad.length) console.log('WARNING sources failed:', JSON.stringify(bad));
  console.log('SMOKE PASS');
} finally {
  server.kill();
}
