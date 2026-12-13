const test = require('node:test');
const assert = require('node:assert/strict');
const { runAudit } = require('../src/scanner');

test('Async audit checks memory, disk space, and local ports', async () => {
  const report = await runAudit(process.cwd(), [3000, 4000]);
  assert.ok(report.checks.some(c => c.id === 'DISK_SPACE'));
  assert.ok(report.checks.some(c => c.id === 'PORT_3000'));
});
