const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { createApp } = require('../src/server');

async function runBenchmark() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nano-bench-'));
  const server = createApp({ dataFile: path.join(tmpDir, 'bench.json'), rateLimitMax: 100000 });
  await new Promise(resolve => server.listen(0, resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const totalRequests = 1000;
  const concurrency = 25;
  const latencies = [];
  let completed = 0;

  const start = performance.now();
  async function worker() {
    while (completed < totalRequests) {
      const idx = completed++;
      if (idx >= totalRequests) break;
      const t0 = performance.now();
      const res = await fetch(`${base}/health`);
      await res.arrayBuffer();
      latencies.push(performance.now() - t0);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsedSec = (performance.now() - start) / 1000;
  latencies.sort((a, b) => a - b);

  const rps = Math.round(totalRequests / elapsedSec);
  const p50 = latencies[Math.floor(latencies.length * 0.50)].toFixed(2);
  const p95 = latencies[Math.floor(latencies.length * 0.95)].toFixed(2);

  console.log(`Benchmark Results (${totalRequests} requests, concurrency ${concurrency}):`);
  console.log(`- Throughput: ${rps} req/sec`);
  console.log(`- p50 Latency: ${p50} ms`);
  console.log(`- p95 Latency: ${p95} ms`);

  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

runBenchmark();
