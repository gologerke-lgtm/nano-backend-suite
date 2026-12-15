# NanoSaga — Zero-Dependency Node.js Distributed Saga Orchestrator

A distributed transaction orchestrator in pure Node.js implementing multi-step Saga workflows, automatic reverse-order (LIFO) compensating rollbacks on downstream failure, execution traces, and idempotency-key deduplication.

## Architecture & Modules
- **Saga Coordinator (`saga.js`)**: `SagaOrchestrator` step pipeline, shared execution context accumulator, LIFO compensation runner, and idempotency cache.
- **Automated Regression Suite (`saga.test.js`)**: `node:test` verification asserting exact LIFO rollback ordering and duplicate idempotency-key suppression.
