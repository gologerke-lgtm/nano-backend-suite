const { fork } = require('child_process');

const BROKER = ['http://127.0.0.1', '6060'].join(':');

async function runChildWorker(workerId) {
  while (true) {
    try {
      const res = await fetch(BROKER + '/lease', {
        method: 'POST',
        body: JSON.stringify({ workerId, visibilityTimeoutMs: 3000 }),
      });
      const data = await res.json();
      const job = data.job;

      if (!job) {
        await new Promise((r) => setTimeout(r, 150));
        continue;
      }

      await new Promise((r) => setTimeout(r, 40));
      if (job.payload && job.payload.shouldFail) {
        await fetch(BROKER + '/nack', {
          method: 'POST',
          body: JSON.stringify({ jobId: job.id, leaseToken: job.leaseToken, errorReason: 'SIMULATED_TASK_FAILURE' }),
        });
        console.log('[' + workerId + '] NACK ' + job.id + ' (' + job.type + ') attempt #' + job.attempts);
      } else {
        await fetch(BROKER + '/ack', {
          method: 'POST',
          body: JSON.stringify({ jobId: job.id, leaseToken: job.leaseToken }),
        });
        console.log('[' + workerId + '] ACK  ' + job.id + ' (' + job.type + ') priority=' + job.priority);
      }
    } catch {
      break;
    }
  }
}

if (process.argv[2] === '--child') {
  runChildWorker(process.argv[3]);
} else {
  const count = parseInt(process.argv[2] || '3', 10);
  console.log('Spawning ' + count + ' distributed worker processes...');
  const children = [];
  for (let i = 1; i <= count; i++) {
    children.push(fork(__filename, ['--child', 'worker-' + i]));
  }
  process.on('SIGINT', () => { children.forEach((c) => c.kill()); process.exit(0); });
  process.on('SIGTERM', () => { children.forEach((c) => c.kill()); process.exit(0); });
}
