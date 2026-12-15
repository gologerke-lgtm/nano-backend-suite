'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const {
  NanoRawHttpServer,
  signJWT,
  verifyJWT,
  TokenBucketLimiter,
  s,
  NanoKV,
  NanoStateMachine,
} = require('../src/index');

function sendRawHttp(port, rawRequest) {
  return new Promise((resolve, reject) => {
    const client = net.createConnection({ host: '127.0.0.1', port }, () => {
      client.write(rawRequest);
    });
    let data = '';
    client.setEncoding('utf8');
    client.on('data', (chunk) => { data += chunk; });
    client.on('end', () => resolve(data));
    client.on('error', reject);
  });
}

test('End-to-end backend stack: NanoRawHttpServer + JWT + RateLimiter + Schema + NanoKV + StateMachine', async (t) => {
  const SECRET = 'suite-integration-secret';
  const limiter = new TokenBucketLimiter({ capacity: 2, refillRate: 0.1 });
  const store = new NanoKV();
  const orderSchema = s.object({
    orderId: s.string().min(3),
    amount: s.number().min(1),
  });

  const fsm = new NanoStateMachine({
    initial: 'PENDING',
    transitions: {
      PENDING: { PAY: 'PAID' },
      PAID: { SHIP: 'SHIPPED' },
    },
  });

  const server = new NanoRawHttpServer(async (req) => {
    const auth = req.headers['authorization'] || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const verified = verifyJWT(token, SECRET);
    if (!verified || !verified.valid) {
      return { statusCode: 401, body: JSON.stringify({ error: 'Unauthorized' }) };
    }

    const userKey = verified.payload.sub || 'anon';
    if (!limiter.consume(userKey, 1).allowed) {
      return { statusCode: 429, body: JSON.stringify({ error: 'Rate limit exceeded' }) };
    }

    const payload = JSON.parse(req.body || '{}');
    const parsed = orderSchema.safeParse(payload);
    if (!parsed.success) {
      return { statusCode: 400, body: JSON.stringify({ error: 'Validation failed' }) };
    }

    fsm.transition('PAY');
    store.set(parsed.data.orderId, { ...parsed.data, status: fsm.state });

    return {
      statusCode: 201,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(store.get(parsed.data.orderId)),
    };
  });

  await server.listen(0, '127.0.0.1');
  const { port } = server.server.address();
  t.after(() => server.close());

  const token = signJWT({ sub: 'user-42' }, SECRET);
  const body = JSON.stringify({ orderId: 'ORD-100', amount: 49.99 });
  const rawReq = [
    'POST /orders HTTP/1.1',
    `Host: 127.0.0.1:${port}`,
    `Authorization: Bearer ${token}`,
    'Content-Type: application/json',
    `Content-Length: ${Buffer.byteLength(body)}`,
    'Connection: close',
    '',
    body,
  ].join('\r\n');

  const res1 = await sendRawHttp(port, rawReq);
  assert.match(res1, /201 Created/);
  assert.match(res1, /"status":"PAID"/);
  assert.equal(store.get('ORD-100').amount, 49.99);
});
