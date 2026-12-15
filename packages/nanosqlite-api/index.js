const http = require('http');
const { initDatabase } = require('./src/db');
const { hashPassword, verifyPassword, signJwt, verifyJwt } = require('./src/auth');

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function createApp({ dbPath = ':memory:', jwtSecret = 'change-me-in-production' } = {}) {
  const db = initDatabase(dbPath);

  const insertUser = db.prepare('INSERT INTO users (email, password_hash, salt) VALUES (?, ?, ?)');
  const findUserByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const insertProject = db.prepare('INSERT INTO projects (user_id, title) VALUES (?, ?)');
  const listProjects = db.prepare('SELECT id, title, status, created_at FROM projects WHERE user_id = ? ORDER BY id DESC');
  const deleteProject = db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?');

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');

      if (req.method === 'GET' && url.pathname === '/health') {
        return sendJson(res, 200, { ok: true, engine: 'node:sqlite' });
      }

      if (req.method === 'POST' && url.pathname === '/auth/register') {
        const { email, password } = await readBody(req);
        if (!email || !password || password.length < 6) {
          return sendJson(res, 400, { error: 'Email and password (min 6 chars) required' });
        }
        const { salt, hash } = hashPassword(password);
        try {
          const info = insertUser.run(email.toLowerCase().trim(), hash, salt);
          const token = signJwt({ sub: Number(info.lastInsertRowid), email }, jwtSecret);
          return sendJson(res, 201, { id: Number(info.lastInsertRowid), email, token });
        } catch (e) {
          if (String(e.message).includes('UNIQUE')) {
            return sendJson(res, 409, { error: 'Email already registered' });
          }
          throw e;
        }
      }

      if (req.method === 'POST' && url.pathname === '/auth/login') {
        const { email, password } = await readBody(req);
        const user = findUserByEmail.get(String(email || '').toLowerCase().trim());
        if (!user || !verifyPassword(String(password || ''), user.salt, user.password_hash)) {
          return sendJson(res, 401, { error: 'Invalid credentials' });
        }
        const token = signJwt({ sub: user.id, email: user.email }, jwtSecret);
        return sendJson(res, 200, { token });
      }

      if (url.pathname.startsWith('/api/projects')) {
        const authHeader = req.headers['authorization'] || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
        const claims = verifyJwt(token, jwtSecret);
        if (!claims) return sendJson(res, 401, { error: 'Unauthorized' });

        if (req.method === 'GET' && url.pathname === '/api/projects') {
          return sendJson(res, 200, { projects: listProjects.all(claims.sub) });
        }

        if (req.method === 'POST' && url.pathname === '/api/projects') {
          const { title } = await readBody(req);
          if (!title) return sendJson(res, 400, { error: 'Project title required' });
          const info = insertProject.run(claims.sub, title);
          return sendJson(res, 201, { id: Number(info.lastInsertRowid), title, status: 'active' });
        }

        const match = url.pathname.match(/^\/api\/projects\/(\d+)$/);
        if (req.method === 'DELETE' && match) {
          const info = deleteProject.run(Number(match[1]), claims.sub);
          return sendJson(res, info.changes ? 200 : 404, { deleted: Boolean(info.changes) });
        }
      }

      return sendJson(res, 404, { error: 'Not Found' });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  });

  return { server, db };
}

module.exports = { createApp };
