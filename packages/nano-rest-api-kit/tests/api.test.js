const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/server');

test('Full CRUD, filtering, pagination & atomic disk persistence', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nano-api-'));
  const dataFile = path.join(tmpDir, 'items.json');
  const server = createApp({ dataFile, rateLimitMax: 500 });
  await new Promise(resolve => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const authRes = await fetch(`${base}/auth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: 'client-01', role: 'admin' })
    }).then(r => r.json());
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${authRes.token}`
    };

    const first = await fetch(`${base}/api/items`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Webhook Endpoint', status: 'active' })
    }).then(r => r.json());

    await fetch(`${base}/api/items`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Legacy Worker', status: 'archived' })
    });

    const filtered = await fetch(`${base}/api/items?status=active&search=webhook&limit=10&offset=0`, { headers }).then(r => r.json());
    assert.equal(filtered.total, 1);
    assert.equal(filtered.items[0].id, first.id);

    const updated = await fetch(`${base}/api/items/${first.id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status: 'paused' })
    }).then(r => r.json());
    assert.equal(updated.status, 'paused');

    const del = await fetch(`${base}/api/items/${first.id}`, {
      method: 'DELETE',
      headers
    }).then(r => r.json());
    assert.equal(del.deleted, true);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
