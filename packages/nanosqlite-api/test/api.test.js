const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../index');

test('full auth + authenticated SQLite CRUD lifecycle', async (t) => {
  const { server, db } = createApp({ dbPath: ':memory:', jwtSecret: 'test-secret' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  t.after(() => {
    server.close();
    db.close();
  });

  // 1. Register user
  const reg = await fetch(`${base}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dev@example.com', password: 'strongpassword123' })
  });
  assert.equal(reg.status, 201);
  const { token } = await reg.json();
  assert.ok(token);

  // 2. Reject unauthenticated access
  const unauth = await fetch(`${base}/api/projects`);
  assert.equal(unauth.status, 401);

  // 3. Create project with Bearer JWT
  const created = await fetch(`${base}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title: 'Zero-Dep SaaS Backend' })
  });
  assert.equal(created.status, 201);
  const project = await created.json();

  // 4. List & delete project
  const listed = await fetch(`${base}/api/projects`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const { projects } = await listed.json();
  assert.equal(projects.length, 1);
  assert.equal(projects[0].title, 'Zero-Dep SaaS Backend');

  const del = await fetch(`${base}/api/projects/${project.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(del.status, 200);
});
