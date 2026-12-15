const http = require('http');
const { NanoQueue } = require('./queue');

const PORT = 6061;
const HOST = '127.0.0.1';
const q = new NanoQueue('broker-state.json');

const HTML = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>NanoQueue Live Monitor</title>
<style>
  body { font-family: system-ui, monospace; background: #0d1117; color: #c9d1d9; padding: 24px; }
  h1 { color: #58a6ff; margin-bottom: 6px; }
  .cards { display: flex; gap: 14px; margin: 18px 0; }
  .card { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 14px 22px; min-width: 140px; }
  .num { font-size: 1.8rem; font-weight: 700; color: #7ee787; }
  .dlq { color: #f85149; }
  button, input { background: #21262d; color: #c9d1d9; border: 1px solid #30363d; padding: 9px 14px; border-radius: 6px; font-family: monospace; }
  button { color: #58a6ff; cursor: pointer; font-weight: 600; }
  pre { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 14px; margin-top: 16px; color: #8b949e; }
</style></head>
<body>
  <h1>NanoQueue Distributed Task Monitor</h1>
  <div class="cards">
    <div class="card"><div>Pending</div><div class="num" id="pending">0</div></div>
    <div class="card"><div>Leased</div><div class="num" id="leased">0</div></div>
    <div class="card"><div>Dead Letter</div><div class="num dlq" id="dlq">0</div></div>
  </div>
  <div>
    <input id="jtype" value="analytics.rollup" />
    <input id="jprio" value="2" size="4" />
    <button onclick="addJob()">Enqueue Job</button>
  </div>
  <pre id="dlqBox">Loading queue state...</pre>
  <script>
    async function refresh() {
      const res = await (await fetch('/api/state')).json();
      document.getElementById('pending').textContent = res.stats.pending;
      document.getElementById('leased').textContent = res.stats.leased;
      document.getElementById('dlq').textContent = res.stats.deadLetter;
      document.getElementById('dlqBox').textContent = 'DLQ Entries: ' + JSON.stringify(res.dlq, null, 2);
    }
    async function addJob() {
      const type = document.getElementById('jtype').value;
      const priority = parseInt(document.getElementById('jprio').value, 10) || 5;
      await fetch('/api/enqueue', { method: 'POST', body: JSON.stringify({ type, priority }) });
      refresh();
    }
    setInterval(refresh, 1500);
    refresh();
  </script>
</body></html>`;

http.createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  if (url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    return res.end(HTML);
  }
  if (url.pathname === '/api/state') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ stats: q.stats(), dlq: q.dlq }));
  }
  if (url.pathname === '/api/enqueue' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const { type, priority } = JSON.parse(body);
      const job = q.enqueue(type, { source: 'web-monitor' }, { priority });
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, job }));
    });
    return;
  }
  res.writeHead(404);
  res.end();
}).listen(PORT, HOST, () => {
  console.log(`NanoQueue Monitor UI running at http://${HOST}:${PORT}`);
});
