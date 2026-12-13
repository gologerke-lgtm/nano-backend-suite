const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { encrypt, decrypt, hashPassword, verifyPassword, generateTOTP, verifyTOTP } = require('../src');

test('AES-256-GCM, PBKDF2, and TOTP 2FA verification', () => {
  const key = crypto.randomBytes(32).toString('hex');
  const sealed = encrypt('api_secret_99', key);
  assert.equal(decrypt(sealed, key), 'api_secret_99');

  const stored = hashPassword('Str0ngP@ss!');
  assert.equal(verifyPassword('Str0ngP@ss!', stored), true);
  assert.equal(verifyPassword('WrongPass', stored), false);

  const secret = crypto.randomBytes(20).toString('hex');
  const code = generateTOTP(secret);
  assert.equal(code.length, 6);
  assert.equal(verifyTOTP(code, secret), true);
});
