# Nano Backend & Security Micro-Suite (v2.0.0)

Four production-ready, zero-dependency Node.js systems built exclusively with native Node built-ins.

## Included Deliverables
1. **`packages/nano-rest-api-kit` (v1.2.1):** Full CRUD REST API with HS256 JWT auth, rate limiter, atomic JSON storage, filtering/pagination, OpenAPI 3.0 spec, and interactive browser playground (`460 req/sec`, `39.82 ms p50`).
2. **`packages/nano-webhook-worker` (v1.0.0):** HMAC-SHA256 webhook receiver with exponential-backoff retry queue and dead-letter inspection (`GET /dead-letter`).
3. **`packages/nano-sys-audit` (v1.1.0):** Cross-platform CLI system & security auditor checking memory, disk space, `.env` permissions, and TCP ports with `--json` and `--md` output.
4. **`packages/nano-crypto-kit` (v1.0.0):** AES-256-GCM authenticated encryption, PBKDF2 password hashing, and RFC 6238 TOTP 2FA generator.

## Run All Tests
```bash
npm test

