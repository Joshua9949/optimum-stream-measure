// Honest measurement: Optimum stream-only gateway (local ws) vs a public
// beacon API SSE feed (ChainSafe Lodestar), same slots, local arrival times.
// Caveat: the public feed is a hosted node, not local gossip — this compares
// two arrival paths to THIS host, it is not a validator attestation test.
import fs from 'node:fs';
import http from 'node:http';
const GENESIS = 1606824023; // Ethereum mainnet genesis, seconds
const out = process.env.RESULTS_FILE || 'results.jsonl';
const seen = new Map();
const rows = [];
function record(slot, kind, extra = {}) {
  const now = Date.now();
  const row = seen.get(slot) || { slot };
  if (!row[kind]) row[kind] = now;
  Object.assign(row, extra);
  seen.set(slot, row);
  if (row.optimum_ms && row.public_ms && !row.written) {
    row.written = true;
    row.delta_ms = row.public_ms - row.optimum_ms; // >0 = Optimum earlier
    row.optimum_into_slot_ms = row.optimum_ms - (GENESIS + slot * 12) * 1000;
    row.public_into_slot_ms = row.public_ms - (GENESIS + slot * 12) * 1000;
    rows.push(row);
    fs.appendFileSync(out, JSON.stringify(row) + '\n');
    console.log(slot, 'delta_ms', row.delta_ms, 'optimum_into_slot_ms', row.optimum_into_slot_ms);
  }
}
function connectOptimum() {
  const ws = new WebSocket('ws://127.0.0.1:9600/api/v1/stream/blocks?mode=metadata');
  ws.onmessage = (e) => {
    try {
      const m = JSON.parse(e.data);
      if (m.type === 'block') record(m.slot, 'optimum_ms', { source: m.source, block_size_bytes: m.block_size_bytes, gateway_received_at_ms: m.received_at_ms });
    } catch {}
  };
  ws.onclose = () => setTimeout(connectOptimum, 2000);
  ws.onerror = () => ws.close();
}
async function connectPublic() {
  try {
    const res = await fetch('https://lodestar-mainnet.chainsafe.io/eth/v1/events?topics=block', { headers: { accept: 'text/event-stream' } });
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const line = chunk.split('\n').find(l => l.startsWith('data:'));
        if (line) { try { const d = JSON.parse(line.slice(5)); record(Number(d.slot), 'public_ms'); } catch {} }
      }
    }
  } catch {}
  setTimeout(connectPublic, 2000);
}
function summary() {
  const d = rows.map(r => r.delta_ms).sort((a, b) => a - b);
  if (!d.length) return { slots_compared: 0 };
  const q = p => d[Math.min(d.length - 1, Math.floor(p * d.length))];
  return {
    slots_compared: d.length,
    optimum_earlier_pct: Math.round(1000 * d.filter(x => x > 0).length / d.length) / 10,
    delta_ms_median: q(0.5), delta_ms_p10: q(0.1), delta_ms_p90: q(0.9),
    delta_ms_min: d[0], delta_ms_max: d[d.length - 1],
    first_slot: rows[0].slot, last_slot: rows[rows.length - 1].slot,
  };
}
const port = Number(process.env.PORT || 8080);
http.createServer(async (req, res) => {
  if (req.url === '/summary') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(summary())); }
  if (req.url === '/results.jsonl') { res.setHeader('content-type', 'text/plain'); return res.end(fs.existsSync(out) ? fs.readFileSync(out) : ''); }
  let gateway = null;
  try { gateway = await (await fetch('http://127.0.0.1:48123/health')).json(); } catch {}
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ ok: true, gateway, summary: summary() }));
}).listen(port, () => console.log('measure http on', port));
connectOptimum(); connectPublic();
