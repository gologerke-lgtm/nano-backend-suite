const crypto = require('node:crypto');

function generateTOTP(secretHex, timestampMs = Date.now(), stepSec = 30) {
  const counter = BigInt(Math.floor(timestampMs / 1000 / stepSec));
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(counter);
  const hmac = crypto.createHmac('sha1', Buffer.from(secretHex, 'hex')).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

function verifyTOTP(token, secretHex, timestampMs = Date.now()) {
  for (const drift of [-30000, 0, 30000]) {
    if (generateTOTP(secretHex, timestampMs + drift) === token) return true;
  }
  return false;
}

module.exports = { generateTOTP, verifyTOTP };
