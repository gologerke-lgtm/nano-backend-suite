#!/usr/bin/env node
const { runAudit } = require('../src/scanner');
(async () => {
  const args = process.argv.slice(2);
  const target = args.find(a => !a.startsWith('--')) || process.cwd();
  const report = await runAudit(target);

  if (args.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else if (args.includes('--md')) {
    console.log(`# System Audit: ${report.host}\n| Check | Status | Detail |\n|---|---|---|`);
    for (const c of report.checks) console.log(`| ${c.id} | ${c.status} | ${c.detail} |`);
  } else {
    console.log(`=== Nano System Audit (${report.host} | ${report.platform}) ===`);
    for (const c of report.checks) console.log(`[${c.status}] ${c.id}: ${c.detail}`);
  }
})();
