# NanoQueue — Zero-Dependency Node.js Task Queue & Worker Scheduler

A lightweight, crash-safe distributed task queue, HTTP job broker, multi-process worker pool, and live browser queue monitor built with pure Node.js built-ins.

## Architecture & Modules
- **Queue & Lease Engine (`queue.js`)**: Priority min-heap ordering, delayed execution, visibility-timeout lease reclaim, exponential backoff retries, atomic `.tmp` persistence, and Dead Letter Queue (DLQ) isolation.
- **HTTP Job Broker (`broker.js`)**: Zero-dependency REST broker (`/enqueue`, `/lease`, `/ack`, `/nack`, `/stats`, `/dlq`) on `127.0.0.1:6060` with background lease expiration sweeping.
- **Multi-Worker Pool (`worker.js`)**: Parallel child-process worker runner (`child_process.fork`) executing tasks concurrently.
- **Live Queue Monitor (`monitor.js`)**: Dark-mode browser dashboard on `127.0.0.1:6061` for real-time queue metrics, DLQ inspection, and one-click job enqueueing.
- **Automated Regression Suite (`queue.test.js`)**: `node:test` verification covering priority ordering, DLQ routing, and expired lease recovery.
