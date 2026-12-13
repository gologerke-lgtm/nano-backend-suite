#!/usr/bin/env node
const crypto = require('node:crypto');
const { generateTOTP } = require('../src/totp');
const [cmd, arg] = process.argv.slice(2);

if (cmd === 'keygen') console.log(crypto.randomBytes(Number(arg || 32)).toString('hex'));
else if (cmd === 'totp' && arg) console.log(generateTOTP(arg));
else console.log('Usage: nano-crypto <keygen [bytes] | totp <secretHex>>');
