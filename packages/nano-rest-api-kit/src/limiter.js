class RateLimiter {
  constructor(maxRequests = 60, windowMs = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.clients = new Map();
  }

  check(ip) {
    const now = Date.now();
    const record = this.clients.get(ip);
    if (!record || now > record.resetAt) {
      this.clients.set(ip, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, remaining: this.maxRequests - 1 };
    }
    if (record.count >= this.maxRequests) {
      return { allowed: false, remaining: 0, retryAfterMs: record.resetAt - now };
    }
    record.count += 1;
    return { allowed: true, remaining: this.maxRequests - record.count };
  }
}

module.exports = { RateLimiter };
