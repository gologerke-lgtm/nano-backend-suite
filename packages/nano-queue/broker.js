const http = require('http');
const { NanoQueue } = require('./queue');

const PORT = 6060;
const HOST = '127.0.0.1';
const queue = new NanoQueue('broker-state.json');

const reaper = setInterval(() => queue.reclaimExpiredLeases(), 1000);

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(new Error('Invalid JSON')); }
    });
  });
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  try {
    if (req.method === 'GET' && url.pathname === '/stats') {
      return json(res, 200, { ok: true, stats: queue.stats() });
    }
    if (req.method === 'GET' && url.pathname === '/dlq') {
      return json(res, 200, { ok: true, dlq: queue.dlq });
    }
    if (req.method === 'POST' && url.pathname === '/enqueue') {
      const { type, payload, priority, delayMs, maxRetries } = await readBody(req);
      if (!type) return json(res, 400, { ok: false, error: 'Missing job type' });
      const job = queue.enqueue(type, payload ?? {}, { priority, delayMs, maxRetries });
      return json(res, 201, { ok: true, job });
    }
    if (req.method === 'POST' && url.pathname === '/lease') {
      const { workerId = 'anon-worker', visibilityTimeoutMs = 5000 } = await readBody(req);
      const job = queue.lease(workerId, visibilityTimeoutMs);
      return json(res, 200, { ok: true, job });
    }
    if (req.method === 'POST' && url.pathname === '/ack') {
      const { jobId, leaseToken } = await readBody(req);
      const ok = queue.ack(jobId, leaseToken);
      return json(res, ok ? 200 : 409, { ok });
    }
    if (req.method === 'POST' && url.pathname === '/nack') {
      const { jobId, leaseToken, errorReason } = await readBody(req);
      const ok = queue.nack(jobId, leaseToken, errorReason);
      return json(res, ok ? 200 : 409, { ok });
    }
    json(res, 404, { ok: false, error: 'Not found' });
  } catch (err) {
    json(res, 400, { ok: false, error: err.message });
  }
});

process.on('SIGINT', () => { clearInterval(reaper); server.close(() => process.exit(0)); });
process.on('SIGTERM', () => { clearInterval(reaper); server.close(() => process.exit(0)); });

server.listen(PORT, HOST, () => {
  console.log(`NanoQueue HTTP Broker active at http://${HOST}:${PORT}`);
});
