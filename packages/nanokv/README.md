# NanoKV v1.0.0

Zero-dependency persistent Node.js key-value and TTL cache engine backed by an append-only log (AOF) with atomic compaction.

## Features
- **In-Memory + Persistent AOF Storage:** Instant in-memory reads with durable newline-delimited JSON persistence on disk.
- **Per-Key TTL Expiration:** Lazy and active expiration cleanup for session tokens, rate limits, and OTPs.
- **Atomic Log Compaction (`compact()`):** Rewrites live keys via `.tmp` atomic rename to reclaim disk space safely.

## Quick Start
    node bin/nanokv.js ./data.aof set session:101 active 60000
    node bin/nanokv.js ./data.aof get session:101
    npm test && npm run bench
