# nano-backend-suite

Zero-dependency Node.js backend monorepo bundling 14 modular primitives (`nano-http`, `nano-jwt`, `nano-rate-limit`, `nano-pool`, `nano-queue`, `nano-saga`, `nano-state`, `nanokv`, `nanoschema`, `nanosqlite-api`, `nano-crypto-kit`, `nano-rest-api-kit`, `nano-sys-audit`, and `nano-webhook-worker`) behind a unified programmatic API and Express-style `NanoApp` router.

## Quick Start

```javascript
const {
  NanoApp,
  signJWT,
  s,
  NanoKV,
  NanoStateMachine,
} = require("nano-backend-suite");

const app = new NanoApp();
const store = new NanoKV();
const schema = s.object({ name: s.string().min(2) });

app.use(NanoApp.jwtAuth("your-secret"));
app.use(NanoApp.rateLimit({ capacity: 20, refillRate: 5 }));

app.post("/items", NanoApp.validateBody(schema), async (ctx) => {
  store.set(ctx.body.name, { createdBy: ctx.user.sub });
  return ctx.json(201, { ok: true, item: ctx.body.name });
});

app.listen(3000);
```

## CLI Verification & Inventory

```bash
# List all 14 bundled zero-dependency modules
node bin/backend-suite.js

# Run native node:test suites across all 14 modules + cross-package integration
npm test

# Filter by module name or emit JSON report
node bin/backend-suite.js --verify --filter jwt --json
```
