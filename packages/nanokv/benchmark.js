const { performance } = require('perf_hooks');
const { NanoKV } = require('./index');

const N = 250_000;
const kv = new NanoKV();

const t0 = performance.now();
for (let i = 0; i < N; i++) kv.set(`key:${i}`, i, 60_000);
const t1 = performance.now();
for (let i = 0; i < N; i++) kv.get(`key:${i}`);
const t2 = performance.now();

console.log(`In-Memory SET (+TTL): ${Math.round(N / ((t1 - t0) / 1000)).toLocaleString()} ops/sec`);
console.log(`In-Memory GET (+TTL): ${Math.round(N / ((t2 - t1) / 1000)).toLocaleString()} ops/sec`);
