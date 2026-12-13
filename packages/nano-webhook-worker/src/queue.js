const crypto = require('node:crypto');

function verifySignature(rawBody, signatureHeader, secret) {
  if (!signatureHeader) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (signatureHeader.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
}

class RetryQueue {
  constructor(handler, maxRetries = 3) {
    this.handler = handler;
    this.maxRetries = maxRetries;
    this.deadLetter = [];
  }
  async enqueue(event) {
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try { return await this.handler(event, attempt); }
      catch (err) {
        if (attempt === this.maxRetries) this.deadLetter.push({ event, error: err.message });
        else await new Promise(r => setTimeout(r, 20 * attempt));
      }
    }
    return null;
  }
}
module.exports = { verifySignature, RetryQueue };
