#!/usr/bin/env node
const { spawn } = require('node:child_process');
const path = require('node:path');

const [cmd, ...args] = process.argv.slice(2);
const routes = {
  api: 'packages/nano-rest-api-kit/src/server.js',
  webhook: 'packages/nano-webhook-worker/src/worker.js',
  audit: 'packages/nano-sys-audit/bin/cli.js',
  crypto: 'packages/nano-crypto-kit/bin/cli.js'
};

if (!routes[cmd]) {
  console.log('Nano Backend Suite v2.1.0\nUsage: node bin/suite.js <api | webhook | audit | crypto> [args]');
  process.exit(0);
}
spawn(process.execPath, [path.join(__dirname, '..', routes[cmd]), ...args], { stdio: 'inherit' });
