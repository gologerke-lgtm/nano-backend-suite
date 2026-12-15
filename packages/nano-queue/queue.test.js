const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { NanoQueue } = require('./queue');

const TEST_STATE = 'test-queue.json';
const clean = () => { if (fs.existsSync(TEST_STATE)) fs.unlinkSync(TEST_STATE); };

test('NanoQueue leases jobs in strict priority order', () => {
  clean();
  const q = new NanoQueue(TEST_STATE);
  q.enqueue('low', {}, { priority: 10 });
  q.enqueue('urgent', {}, { priority: 1 });
  q.enqueue('medium', {}, { priority: 5 });

  assert.equal(q.lease('w1').type, 'urgent');
  assert.equal(q.lease('w1').type, 'medium');
  assert.equal(q.lease('w1').type, 'low');
  clean();
});

test('NanoQueue moves jobs to DLQ after maxRetries exceeded', () => {
  clean();
  const q = new NanoQueue(TEST_STATE);
  q.enqueue('flaky.task', { id: 99 }, { priority: 1, maxRetries: 0 });

  const job = q.lease('w1', 5000);
  q.nack(job.id, job.leaseToken, 'BOOM');

  assert.equal(q.stats().pending, 0);
  assert.equal(q.stats().deadLetter, 1);
  assert.equal(q.dlq[0].lastError, 'BOOM');
  clean();
});

test('NanoQueue reclaims expired worker leases automatically', async () => {
  clean();
  const q = new NanoQueue(TEST_STATE);
  q.enqueue('slow.task', {}, { priority: 1, maxRetries: 2 });

  const first = q.lease('dead-worker', 40);
  assert.equal(first.attempts, 1);

  await new Promise((r) => setTimeout(r, 60));
  assert.equal(q.reclaimExpiredLeases(), 1);
  clean();
});
