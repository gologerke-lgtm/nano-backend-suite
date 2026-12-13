const http = require('node:http');
const { verifySignature, RetryQueue } = require('./queue');

function createWorker(options = {}) {
  const secret = options.secret || process.env.WEBHOOK_SECRET || 'whsec_test_secret';
  const queue = new RetryQueue(options.handler || (async evt => ({ processed: evt.id })), options.maxRetries || 3);

  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/dead-letter') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ deadLetter: queue.deadLetter }));
    }
    if (req.method === 'POST' && req.url === '/webhook') {
      let raw = '';
      req.on('data', c => raw += c);
      req.on('end', async () => {
        const sig = req.headers['x-hub-signature-256'];
        if (!verifySignature(raw, sig, secret)) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'Invalid signature' }));
        }
        const event = JSON.parse(raw || '{}');
        const result = await queue.enqueue(event);
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ accepted: true, result, deadLetterCount: queue.deadLetter.length }));
      });
      return;
    }
    res.writeHead(404).end();
  });
  return { server, queue };
}

if (require.main === module) {
  createWorker().server.listen(4000, () => console.log('Webhook worker listening on :4000'));
}
module.exports = { createWorker };
