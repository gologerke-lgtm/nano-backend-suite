'use strict';

const net = require('node:net');
const { parseHttpRequest, formatHttpResponse } = require('../packages/nano-http/http');
const { verifyJWT } = require('../packages/nano-jwt/jwt');
const { TokenBucketLimiter } = require('../packages/nano-rate-limit/src/limiter');

class NanoApp {
  constructor() {
    this.middlewares = [];
    this.routes = [];
    this.tcpServer = null;
  }

  use(fn) {
    this.middlewares.push(fn);
    return this;
  }

  route(method, pathname, ...handlers) {
    const normalizedMethod = method.toUpperCase();
    const paramNames = [];
    const regexStr = '^' + pathname
      .replace(/\/+$/, '')
      .replace(/:([A-Za-z0-9_]+)/g, (_, key) => {
        paramNames.push(key);
        return '([^/]+)';
      }) + '/?$';

    this.routes.push({
      method: normalizedMethod,
      pathname,
      regex: new RegExp(regexStr),
      paramNames,
      handlers,
    });
    return this;
  }

  get(pathname, ...handlers) { return this.route('GET', pathname, ...handlers); }
  post(pathname, ...handlers) { return this.route('POST', pathname, ...handlers); }
  put(pathname, ...handlers) { return this.route('PUT', pathname, ...handlers); }
  delete(pathname, ...handlers) { return this.route('DELETE', pathname, ...handlers); }

  static jwtAuth(secret) {
    return async (ctx, next) => {
      const auth = ctx.headers['authorization'] || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
      try {
        ctx.user = verifyJWT(token, secret);
      } catch {
        return ctx.json(401, { error: 'Unauthorized' });
      }
      return next();
    };
  }

  static rateLimit(options = {}) {
    const limiter = new TokenBucketLimiter({
      capacity: options.capacity || 10,
      refillRate: options.refillRate || 1,
    });
    return async (ctx, next) => {
      const key = (ctx.user && ctx.user.sub) || ctx.headers['x-forwarded-for'] || 'global';
      if (!limiter.consume(key, 1).allowed) {
        return ctx.json(429, { error: 'Too Many Requests' });
      }
      return next();
    };
  }

  static validateBody(schema) {
    return async (ctx, next) => {
      let parsedBody = {};
      if (ctx.rawBody) {
        try {
          parsedBody = JSON.parse(ctx.rawBody);
        } catch {
          return ctx.json(400, { error: 'Invalid JSON body' });
        }
      }
      const result = schema.safeParse(parsedBody);
      const isValid = Boolean(result && (result.ok ?? result.success));
      if (!isValid) {
        return ctx.json(400, { error: 'Validation failed', issues: result?.errors ?? result?.error });
      }
      ctx.body = result.value ?? result.data;
      return next();
    };
  }

  async handle(req) {
    const urlObj = new URL(req.path || req.url || '/', 'http://localhost');
    const method = (req.method || 'GET').toUpperCase();

    let matchedRoute = null;
    const params = {};

    for (const r of this.routes) {
      if (r.method !== method) continue;
      const m = urlObj.pathname.match(r.regex);
      if (m) {
        matchedRoute = r;
        r.paramNames.forEach((name, idx) => {
          params[name] = decodeURIComponent(m[idx + 1]);
        });
        break;
      }
    }

    let response = null;
    const ctx = {
      method,
      path: urlObj.pathname,
      query: Object.fromEntries(urlObj.searchParams.entries()),
      headers: req.headers || {},
      rawBody: req.body || '',
      body: null,
      params,
      user: null,
      json(statusCode, data) {
        response = {
          status: statusCode,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        };
        return response;
      },
      text(statusCode, str) {
        response = {
          status: statusCode,
          headers: { 'Content-Type': 'text/plain' },
          body: String(str),
        };
        return response;
      },
    };

    const chain = [
      ...this.middlewares,
      ...(matchedRoute
        ? matchedRoute.handlers
        : [async (c) => c.json(404, { error: 'Not Found' })]),
    ];

    let index = -1;
    const dispatch = async (i) => {
      if (i <= index) throw new Error('next() called multiple times');
      index = i;
      const fn = chain[i];
      if (!fn) return;
      const ret = await fn(ctx, () => dispatch(i + 1));
      if (!response && ret && typeof ret === 'object' && (ret.status || ret.statusCode)) {
        response = {
          status: ret.status || ret.statusCode,
          headers: ret.headers || { 'Content-Type': 'application/json' },
          body: typeof ret.body === 'string' ? ret.body : JSON.stringify(ret.body),
        };
      }
    };

    try {
      await dispatch(0);
    } catch (err) {
      return ctx.json(500, { error: err.message || 'Internal Server Error' });
    }

    return response || ctx.json(204, {});
  }

  listen(port = 0, host = '127.0.0.1') {
    return new Promise((resolve) => {
      this.tcpServer = net.createServer((socket) => {
        let buffer = Buffer.alloc(0);
        socket.on('data', async (chunk) => {
          buffer = Buffer.concat([buffer, chunk]);
          try {
            const req = parseHttpRequest(buffer);
            if (!req) return;
            const expectedLen = Number(req.headers['content-length'] || 0);
            if (Buffer.byteLength(req.body, 'utf8') < expectedLen) return;
            const res = await this.handle(req);
            socket.end(formatHttpResponse(res));
          } catch (err) {
            socket.end(formatHttpResponse({ status: 400, body: { error: err.message } }));
          }
        });
      });

      this.tcpServer.listen(port, host, () => {
        resolve(this.tcpServer.address());
      });
    });
  }

  close() {
    return new Promise((resolve) => {
      if (!this.tcpServer) return resolve();
      this.tcpServer.close(() => {
        this.tcpServer = null;
        resolve();
      });
    });
  }
}

module.exports = { NanoApp };
