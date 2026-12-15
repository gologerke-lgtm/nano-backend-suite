#!/usr/bin/env node
const { NanoKV } = require('../index');

const [, , dbFile, cmd, key, val, ttl] = process.argv;
if (!dbFile || !cmd || dbFile === '--help') {
  console.log(`
NanoKV v1.0.0 - Zero-Dependency Persistent Key-Value & TTL Store

Usage:
  nanokv <db.aof> set <key> <value> [ttlMs]
  nanokv <db.aof> get <key>
  nanokv <db.aof> del <key>
  nanokv <db.aof> compact
`);
  process.exit(0);
}

const kv = new NanoKV(dbFile);
if (cmd === 'set') {
  kv.set(key, val, ttl ? Number(ttl) : 0);
  console.log('OK');
} else if (cmd === 'get') {
  const res = kv.get(key);
  console.log(res === undefined ? '(nil)' : res);
} else if (cmd === 'del') {
  console.log(kv.del(key) ? '1' : '0');
} else if (cmd === 'compact') {
  console.log(`Compacted to ${kv.compact()} live keys`);
}
