const { renderDashboard } = require("./dashboard");
const http = require('node:http');
const path = require('node:path');
const { signToken, verifyToken } = require('./auth');
const { RateLimiter } = require('./limiter');
const { JsonStore } = require('./storage');

const SECRET = process.env.JWT_SECRET || 'dev-secret-key-replace-in-prod';

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload)
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1e6) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function createApp(options = {}) {
  const dataFile = options.dataFile || path.join(process.cwd(), 'data', 'items.json');
  const store = new JsonStore(dataFile);
  const limiter = new RateLimiter(
    options.rateLimitMax ?? Number(process.env.RATE_LIMIT_MAX || 120),
    options.rateLimitWindowMs ?? Number(process.env.RATE_LIMIT_WINDOW_MS || 60000)
  );

  return http.createServer(async (req, res) => {
    const ip = req.socket.remoteAddress || '127.0.0.1';
    const rate = limiter.check(ip);
    res.setHeader('X-RateLimit-Remaining', String(rate.remaining));
    if (!rate.allowed) {
      return sendJson(res, 429, { error: 'Too Many Requests' });
    }

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && url.pathname === '/') { const h = renderDashboard(); res.writeHead(200, {'Content-Type':'text/html'}); return res.end(h); }
    if (req.method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, { status: 'ok', version: '1.2.0', uptime: process.uptime() });
    }

    if (req.method === 'POST' && url.pathname === '/auth/token') {
      try {
        const body = await readBody(req);
        if (!body.clientId || typeof body.clientId !== 'string') {
          return sendJson(res, 400, { error: 'clientId is required' });
        }
        const token = signToken({ sub: body.clientId, role: body.role || 'user' }, SECRET);
        return sendJson(res, 200, { token, expiresIn: 3600 });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    if (url.pathname === '/api/items' || url.pathname.startsWith('/api/items/')) {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
      const user = verifyToken(token, SECRET);
      if (!user) return sendJson(res, 401, { error: 'Unauthorized' });

      const itemId = url.pathname.startsWith('/api/items/')
        ? decodeURIComponent(url.pathname.slice('/api/items/'.length))
        : null;

      if (!itemId) {
        if (req.method === 'GET') {
          let results = store.list();
          const status = url.searchParams.get('status');
          const search = url.searchParams.get('search');
          const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit') || 50)));
          const offset = Math.max(0, Number(url.searchParams.get('offset') || 0));

          if (status) results = results.filter(i => i.status === status);
          if (search) {
            const q = search.toLowerCase();
            results = results.filter(i => i.name.toLowerCase().includes(q));
          }

          const total = results.length;
          const items = results.slice(offset, offset + limit);
          return sendJson(res, 200, { items, total, limit, offset, user: user.sub });
        }
        if (req.method === 'POST') {
          try {
            const body = await readBody(req);
            if (!body.name || typeof body.name !== 'string') {
              return sendJson(res, 400, { error: 'name is required' });
            }
            const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            const item = store.create({
              id,
              name: body.name.trim(),
              status: body.status || 'active',
              owner: user.sub,
              createdAt: new Date().toISOString()
            });
            return sendJson(res, 201, item);
          } catch (err) {
            return sendJson(res, 400, { error: err.message });
          }
        }
      } else {
        if (req.method === 'GET') {
          const found = store.get(itemId);
          return found ? sendJson(res, 200, found) : sendJson(res, 404, { error: 'Item not found' });
        }
        if (req.method === 'PATCH') {
          try {
            const body = await readBody(req);
            const patch = {};
            if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
            if (typeof body.status === 'string' && body.status.trim()) patch.status = body.status.trim();
            const updated = store.update(itemId, patch);
            return updated ? sendJson(res, 200, updated) : sendJson(res, 404, { error: 'Item not found' });
          } catch (err) {
            return sendJson(res, 400, { error: err.message });
          }
        }
        if (req.method === 'DELETE') {
          const removed = store.delete(itemId);
          return removed ? sendJson(res, 200, { deleted: true, id: itemId }) : sendJson(res, 404, { error: 'Item not found' });
        }
      }
    }

    return sendJson(res, 404, { error: 'Not Found' });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  createApp().listen(port, () => console.log(`Server listening on http://localhost:${port}`));
}

module.exports = { createApp };
