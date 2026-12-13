const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createWorker } = require('../src/worker');

test('Verifies HMAC signature, retries transient errors, and tracks dead-letter', async () => {
  let calls = 0;
  const { server } = createWorker({
    secret: 'sec_123',
    maxRetries: 3,
    handler: async (evt) => {
      calls++;
      if (evt.failAlways) throw new Error('Downstream timeout');
      if (calls === 1) throw new Error('Transient 503');
      return { ok: true, attempt: calls };
    }
  });
  await new Promise(r => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const sign = body => 'sha256=' + crypto.createHmac('sha256', 'sec_123').update(body).digest('hex');

  try {
    const bad = await fetch(`${base}/webhook`, { method: 'POST', body: '{}' });
    assert.equal(bad.status, 401);

    const goodBody = JSON.stringify({ id: 'evt_1' });
    const ok = await fetch(`${base}/webhook`, {
      method: 'POST',
      headers: { 'x-hub-signature-256': sign(goodBody) },
      body: goodBody
    }).then(r => r.json());
    assert.equal(ok.result.attempt, 2);

    const failBody = JSON.stringify({ id: 'evt_2', failAlways: true });
    await fetch(`${base}/webhook`, {
      method: 'POST',
      headers: { 'x-hub-signature-256': sign(failBody) },
      body: failBody
    });
    const dlq = await fetch(`${base}/dead-letter`).then(r => r.json());
    assert.equal(dlq.deadLetter.length, 1);
  } finally {
    server.close();
  }
});
