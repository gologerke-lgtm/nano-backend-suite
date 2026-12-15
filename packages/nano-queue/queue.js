const fs = require('fs');
const crypto = require('crypto');

class NanoQueue {
  constructor(statePath = 'queue-state.json') {
    this.statePath = statePath;
    this.jobs = new Map(); // id -> job
    this.dlq = [];
    this._load();
  }

  _load() {
    if (!fs.existsSync(this.statePath)) return;
    const raw = JSON.parse(fs.readFileSync(this.statePath, 'utf8'));
    for (const job of raw.jobs || []) {
      this.jobs.set(job.id, job);
    }
    this.dlq = raw.dlq || [];
  }

  _persist() {
    const tmp = `${this.statePath}.tmp`;
    const snapshot = {
      savedAt: new Date().toISOString(),
      jobs: Array.from(this.jobs.values()),
      dlq: this.dlq,
    };
    fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), 'utf8');
    fs.renameSync(tmp, this.statePath);
  }

  enqueue(type, payload, { priority = 5, delayMs = 0, maxRetries = 2 } = {}) {
    const id = `job_${crypto.randomBytes(6).toString('hex')}`;
    const now = Date.now();
    const job = {
      id,
      type,
      payload,
      priority, // Lower number = higher priority (1 = urgent, 10 = low)
      status: 'PENDING',
      availableAt: now + delayMs,
      attempts: 0,
      maxRetries,
      leaseToken: null,
      leaseExpiresAt: null,
      lastError: null,
      createdAt: now,
    };
    this.jobs.set(id, job);
    this._persist();
    return job;
  }

  reclaimExpiredLeases() {
    const now = Date.now();
    let reclaimed = 0;

    for (const job of Array.from(this.jobs.values())) {
      if (job.status === 'LEASED' && job.leaseExpiresAt && now >= job.leaseExpiresAt) {
        if (job.attempts > job.maxRetries) {
          this.jobs.delete(job.id);
          this.dlq.push({ ...job, status: 'DEAD', failedAt: now, lastError: job.lastError || 'LEASE_TIMEOUT_EXHAUSTED' });
        } else {
          const backoffMs = Math.min(30000, 100 * 2 ** (job.attempts - 1));
          job.status = 'PENDING';
          job.leaseToken = null;
          job.leaseExpiresAt = null;
          job.availableAt = now + backoffMs;
          job.lastError = 'LEASE_EXPIRED';
        }
        reclaimed++;
      }
    }

    if (reclaimed > 0) this._persist();
    return reclaimed;
  }

  lease(workerId, visibilityTimeoutMs = 5000) {
    this.reclaimExpiredLeases();
    const now = Date.now();

    const candidates = Array.from(this.jobs.values())
      .filter((j) => j.status === 'PENDING' && j.availableAt <= now)
      .sort((a, b) => a.priority - b.priority || a.createdAt - b.createdAt);

    if (candidates.length === 0) return null;

    const job = candidates[0];
    job.status = 'LEASED';
    job.attempts += 1;
    job.workerId = workerId;
    job.leaseToken = crypto.randomBytes(8).toString('hex');
    job.leaseExpiresAt = now + visibilityTimeoutMs;

    this._persist();
    return { ...job };
  }

  ack(jobId, leaseToken) {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== 'LEASED' || job.leaseToken !== leaseToken) {
      return false;
    }
    this.jobs.delete(jobId);
    this._persist();
    return true;
  }

  nack(jobId, leaseToken, errorReason = 'WORKER_ERROR') {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== 'LEASED' || job.leaseToken !== leaseToken) {
      return false;
    }

    job.lastError = errorReason;
    if (job.attempts > job.maxRetries) {
      this.jobs.delete(jobId);
      this.dlq.push({ ...job, status: 'DEAD', failedAt: Date.now() });
    } else {
      const backoffMs = Math.min(30000, 100 * 2 ** (job.attempts - 1));
      job.status = 'PENDING';
      job.leaseToken = null;
      job.leaseExpiresAt = null;
      job.availableAt = Date.now() + backoffMs;
    }

    this._persist();
    return true;
  }

  stats() {
    this.reclaimExpiredLeases();
    let pending = 0;
    let leased = 0;
    for (const j of this.jobs.values()) {
      if (j.status === 'PENDING') pending++;
      else if (j.status === 'LEASED') leased++;
    }
    return { pending, leased, deadLetter: this.dlq.length };
  }
}

if (require.main === module) {
  if (fs.existsSync('queue-state.json')) fs.unlinkSync('queue-state.json');
  const q = new NanoQueue();

  q.enqueue('email.send', { to: 'user@example.com' }, { priority: 5 });
  q.enqueue('trade.execute', { symbol: 'BTCUSD', side: 'BUY' }, { priority: 1, maxRetries: 1 });

  // Highest priority job (priority 1) is leased first even though enqueued second
  const firstLease = q.lease('worker-alpha', 80);
  console.log('1. Leased highest-priority job:', firstLease.type, '| priority:', firstLease.priority);

  // Simulate worker-alpha crashing without calling ack() -> lease expires after 80ms
  setTimeout(() => {
    const reclaimed = q.reclaimExpiredLeases();
    console.log('2. Reclaimed expired leases after worker crash:', reclaimed);

    // Wait for 100ms exponential backoff and re-lease on worker-beta
    setTimeout(() => {
      const retryLease = q.lease('worker-beta', 5000);
      console.log('3. Re-leased on worker-beta (attempt #' + retryLease.attempts + '):', retryLease.type);
      q.ack(retryLease.id, retryLease.leaseToken);
      console.log('4. Queue stats after ACK:', q.stats());
    }, 120);
  }, 100);
}

module.exports = { NanoQueue };
