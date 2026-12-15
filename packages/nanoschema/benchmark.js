const { performance } = require('perf_hooks');
const { s } = require('./index');

const PayloadSchema = s.object({
  userId: s.number().int().min(1),
  email: s.string().email(),
  active: s.boolean(),
  scopes: s.array(s.string())
});

const sample = { userId: 42, email: 'admin@example.com', active: true, scopes: ['read', 'write'] };
const N = 200_000;
const t0 = performance.now();
for (let i = 0; i < N; i++) PayloadSchema.parse(sample);
const t1 = performance.now();

console.log(`Schema Object Validation: ${Math.round(N / ((t1 - t0) / 1000)).toLocaleString()} objects/sec`);
