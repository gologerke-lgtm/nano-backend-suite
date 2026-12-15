# Nano Backend Suite (v1.0.0)

A complete, zero-dependency Node.js backend engineering toolkit covering HTTP routing, JWT authentication, rate limiting, connection pooling, state machines, sagas, queues, SQLite/KV persistence, and schema validation.

Built exclusively with native Node.js modules—zero external packages, zero supply-chain bloat, and instant startup.

## Included Modules

- nano-http: Lightweight zero-dependency HTTP server and router
- nano-jwt: Native crypto-backed JSON Web Token signing and verification
- nano-rate-limit: In-memory token-bucket and sliding-window rate limiter
- nano-pool: Generic async resource and connection pool manager
- nano-state: Deterministic finite state machine engine
- nano-saga: Distributed transaction orchestrator with rollback compensation
- nano-queue: Fast async job queue with concurrency control
- nanosqlite-api: Minimalist SQLite API wrapper
- nanokv: Persistent key-value store engine
- nanoschema: Fast runtime schema validator

## Quick Start

List all included modules:
    node bin/backend-suite.js

Run verification tests across all bundled modules:
    npm test
