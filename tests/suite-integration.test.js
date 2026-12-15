'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const {
  NanoApp,
  signJWT,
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

test('NanoApp full stack: JWT + RateLimit + Schema + NanoKV + StateMachine + params', async (t) => {
  const SECRET = 'suite-integration-secret';
  const store = new NanoKV();
  const orderSchema = s.object({
    orderId: s.string().min(3),
    amount: s.number().min(1),
  });

  const fsm = new NanoStateMachine({
    initial: 'PENDING',
    states: {
      PENDING: { on: { PAY: 'PAID' } },
      PAID: { on: { SHIP: 'SHIPPED' } },
    },
  });

  const app = new NanoApp();
  app.use(NanoApp.jwtAuth(SECRET));
  app.use(NanoApp.rateLimit({ capacity: 5, refillRate: 1 }));

  app.post('/orders', NanoApp.validateBody(orderSchema), async (ctx) => {
    fsm.send('PAY');
    const record = { ...ctx.body, owner: ctx.user.sub, status: fsm.current };
    store.set(record.orderId, record);
    return ctx.json(201, record);
  });

  app.get('/orders/:id', async (ctx) => {
    const found = store.get(ctx.params.id);
    if (!found) return ctx.json(404, { error: 'Order not found' });
    return ctx.json(200, found);
  });

  const addr = await app.listen(0, '127.0.0.1');
  t.after(() => app.close());

  const token = signJWT({ sub: 'user-42' }, SECRET);
  const body = JSON.stringify({ orderId: 'ORD-100', amount: 49.99 });

  const postRes = await sendRawHttp(addr.port, [
    'POST /orders HTTP/1.1',
    `Host: 127.0.0.1:${addr.port}`,
    `Authorization: Bearer ${token}`,
    'Content-Type: application/json',
    `Content-Length: ${Buffer.byteLength(body)}`,
    'Connection: close',
    '',
    body,
  ].join('\r\n'));

  assert.match(postRes, /201 Created/);
  assert.match(postRes, /"status":"PAID"/);

  const getRes = await sendRawHttp(addr.port, [
    'GET /orders/ORD-100 HTTP/1.1',
    `Host: 127.0.0.1:${addr.port}`,
    `Authorization: Bearer ${token}`,
    'Connection: close',
    '',
    '',
  ].join('\r\n'));

  assert.match(getRes, /200 OK/);
  assert.match(getRes, /"owner":"user-42"/);
});
