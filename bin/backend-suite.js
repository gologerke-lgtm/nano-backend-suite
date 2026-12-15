#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseArgs } = require('node:util');

const packagesDir = path.resolve(__dirname, '..', 'packages');
const rootTestsDir = path.resolve(__dirname, '..', 'tests');

function discoverModules(filter = '') {
  const needle = filter.trim().toLowerCase();
  return fs.readdirSync(packagesDir)
    .filter((name) => fs.statSync(path.join(packagesDir, name)).isDirectory())
    .filter((name) => !needle || name.toLowerCase().includes(needle))
    .sort()
    .map((name) => {
      const dir = path.join(packagesDir, name);
      const pkgPath = path.join(dir, 'package.json');
      const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : {};
      const entries = fs.readdirSync(dir);
      const hasTestDir = entries.includes('test') || entries.includes('tests');
      const rootTestFiles = entries.filter((f) => f.endsWith('.test.js'));
      const testCount = hasTestDir ? 'dir' : rootTestFiles.length;
      return {
        name,
        dir,
        version: pkg.version || '1.0.0',
        description: pkg.description || '',
        hasTests: hasTestDir || rootTestFiles.length > 0,
        testMode: hasTestDir ? 'directory' : (rootTestFiles.length > 0 ? `${rootTestFiles.length} root file(s)` : 'none'),
        testCount,
      };
    });
}

const { values } = parseArgs({
  options: {
    verify: { type: 'boolean', short: 'v', default: false },
    filter: { type: 'string', short: 'f', default: '' },
    json: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
});

if (values.help) {
  console.log(`Usage: backend-suite [options]

Options:
  -v, --verify          Run native node:test suites across all bundled modules
  -f, --filter <name>   Filter modules by substring (e.g. --filter jwt)
      --json            Output module inventory or verification results as JSON
  -h, --help            Show this help message`);
  process.exit(0);
}

const modules = discoverModules(values.filter);

if (values.verify) {
  const results = [];
  let passed = 0;

  for (const mod of modules) {
    if (!mod.hasTests) {
      results.push({ name: mod.name, status: 'SKIP', durationMs: 0 });
      if (!values.json) console.log(`[SKIP] ${mod.name} (no test files)`);
      continue;
    }

    const t0 = Date.now();
    const res = spawnSync(process.execPath, ['--test'], {
      cwd: mod.dir,
      encoding: 'utf8',
    });
    const durationMs = Date.now() - t0;
    const ok = res.status === 0;
    if (ok) passed += 1;

    results.push({
      name: mod.name,
      status: ok ? 'PASS' : 'FAIL',
      durationMs,
      ...(ok ? {} : { stderr: (res.stderr || res.stdout || '').trim().slice(0, 400) }),
    });

    if (!values.json) {
      console.log(`${ok ? '[PASS]' : '[FAIL]'} ${mod.name.padEnd(20)} (${durationMs}ms)`);
      if (!ok && (res.stderr || res.stdout)) {
        console.error(res.stderr || res.stdout);
      }
    }
  }

  let integrationOk = true;
  if (!values.filter && fs.existsSync(rootTestsDir)) {
    const t0 = Date.now();
    const res = spawnSync(process.execPath, ['--test'], {
      cwd: rootTestsDir,
      encoding: 'utf8',
    });
    const durationMs = Date.now() - t0;
    integrationOk = res.status === 0;
    results.push({
      name: 'suite-integration',
      status: integrationOk ? 'PASS' : 'FAIL',
      durationMs,
    });
    if (!values.json) {
      console.log(`${integrationOk ? '[PASS]' : '[FAIL]'} ${'suite-integration'.padEnd(20)} (${durationMs}ms)`);
    }
  }

  const totalTested = modules.filter((m) => m.hasTests).length;
  const allOk = passed === totalTested && integrationOk;

  if (values.json) {
    console.log(JSON.stringify({ ok: allOk, passed, totalTested, results }, null, 2));
  } else {
    console.log(`\nVerified ${passed}/${totalTested} backend modules.`);
  }

  process.exit(allOk ? 0 : 1);
}

if (values.json) {
  console.log(JSON.stringify({ count: modules.length, modules }, null, 2));
  process.exit(0);
}

console.log(`=== NANO BACKEND SUITE v1.0.0 (${modules.length} Zero-Dependency Modules) ===\n`);
for (const mod of modules) {
  console.log(`  - ${mod.name.padEnd(20)} v${mod.version.padEnd(7)} [${mod.testMode}] ${mod.description}`);
}
console.log('\nCommands:');
console.log('  node bin/backend-suite.js                     List all bundled backend modules');
console.log('  node bin/backend-suite.js --verify            Run native node:test checks across all modules');
console.log('  node bin/backend-suite.js --verify --json     Output verification report as JSON\n');
