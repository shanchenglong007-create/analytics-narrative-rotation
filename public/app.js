function fmtUsd(v) {
  if (v == null) return 'unknown';
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(2)}`;
}
function fmtPct(v) {
  if (v == null) return 'unknown';
  return `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;
}
function pctClass(v) { return v == null ? '' : (v >= 0 ? 'up' : 'down'); }
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

async function load() {
  let data;
  try {
    const res = await fetch('/api/rotation');
    data = await res.json();
  } catch (e) {
    document.getElementById('note').textContent = 'Could not reach the server: ' + e.message;
    return;
  }
  document.getElementById('note').textContent = data.note || 'No note.';
  document.getElementById('generatedAt').textContent = 'Generated at ' + (data.generatedAt || 'unknown') + ' · ' + (data.disclaimer || '');
  document.getElementById('snapshotNote').textContent = data.snapshotNote || '';

  const prev = {};
  for (const r of (data.sinceLastSnapshot?.rows || [])) prev[r.id] = r.changePct;
  const rows = (data.sectors?.rows || []).map((r) => `<tr><td>${esc(r.label)}</td><td class="num">${fmtUsd(r.marketCapUsd)}</td><td class="num">${r.sharePct == null ? 'unknown' : r.sharePct.toFixed(1) + '%'}</td><td class="num ${pctClass(r.change24hPct)}">${fmtPct(r.change24hPct)}</td><td class="num ${pctClass(prev[r.id])}">${fmtPct(prev[r.id])}</td></tr>`).join('');
  document.getElementById('sectors').innerHTML = rows || '<tr><td colspan="5">No sector data — upstream unavailable.</td></tr>';

  const tr = (data.trending || []).map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.dex)}</td><td class="num">${fmtUsd(p.volume24hUsd)}</td><td class="num ${pctClass(p.priceChange24hPct)}">${fmtPct(p.priceChange24hPct)}</td><td class="num">${fmtUsd(p.reserveUsd)}</td><td>${esc((p.poolCreatedAt || '').slice(0, 10))}</td></tr>`).join('');
  document.getElementById('trending').innerHTML = tr || '<tr><td colspan="6">No trending pools — upstream unavailable.</td></tr>';

  const l = data.launches;
  if (l) {
    document.getElementById('launches').innerHTML =
      `<div class="card"><b>${l.count}</b><span>new pools listed</span></div>` +
      `<div class="card"><b>${l.withTrades}</b><span>with ≥1 trade in 24h</span></div>` +
      `<div class="card"><b>${fmtUsd(l.medianVolume24hUsd)}</b><span>median 24h volume</span></div>` +
      `<div class="card"><b>${fmtUsd(l.medianReserveUsd)}</b><span>median liquidity (reported for ${l.reserveReportedFor} of ${l.count})</span></div>` +
      `<div class="card"><b>${esc(l.topDex || 'unknown')}</b><span>top launchpad by new pools</span></div>`;
    const np = (l.pools || []).slice(0, 20).map((p) => `<tr><td>${esc(p.name)}</td><td>${esc(p.dex)}</td><td class="num">${fmtUsd(p.volume24hUsd)}</td><td class="num">${p.trades24h ?? 'unknown'}</td><td class="num">${fmtUsd(p.reserveUsd)}</td><td>${esc((p.poolCreatedAt || '').slice(0, 19).replace('T', ' '))}</td></tr>`).join('');
    document.getElementById('newPools').innerHTML = np;
  } else {
    document.getElementById('launches').textContent = 'No new-pool data — upstream unavailable.';
    document.getElementById('newPools').innerHTML = '<tr><td colspan="6">No data.</td></tr>';
  }

  document.getElementById('sources').innerHTML = (data.sources || []).map((s) => `<li>${esc(s.name)} — ${s.ok ? 'OK' : 'FAILED' + (s.status ? ' (HTTP ' + s.status + ')' : '') + (s.detail ? ': ' + esc(s.detail) : '')}</li>`).join('');
}
load();
