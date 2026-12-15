const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { NanoKV } = require('../index');

test('set, get, del, and TTL expiration work accurately', async () => {
  const kv = new NanoKV();
  kv.set('user:1', { name: 'Collokim' });
  assert.deepEqual(kv.get('user:1'), { name: 'Collokim' });

  kv.set('otp', '482910', 40);
  assert.equal(kv.get('otp'), '482910');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(kv.get('otp'), undefined);

  assert.equal(kv.del('user:1'), true);
  assert.equal(kv.has('user:1'), false);
});

test('persists to AOF file, recovers after restart, and compacts dead entries', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nanokv-'));
  const aof = path.join(tmpDir, 'store.aof');

  const db1 = new NanoKV(aof);
  db1.set('k1', 'v1');
  db1.set('k2', 'v2');
  db1.set('k1', 'v1-updated');
  db1.del('k2');

  // Simulate process restart
  const db2 = new NanoKV(aof);
  assert.equal(db2.get('k1'), 'v1-updated');
  assert.equal(db2.get('k2'), undefined);
  assert.equal(db2.size(), 1);

  const beforeBytes = fs.statSync(aof).size;
  const liveKeys = db2.compact();
  const afterBytes = fs.statSync(aof).size;
  assert.equal(liveKeys, 1);
  assert.ok(afterBytes < beforeBytes);
});
