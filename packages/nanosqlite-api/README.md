# NanoSQLite-API v1.0.0

Zero-dependency Node.js + native `node:sqlite` REST API Starter Kit with WAL mode, PBKDF2 password hashing, HMAC-SHA256 JWT authentication, and full CRUD endpoints.

## Features
- **Native `node:sqlite` Storage (`src/db.js`):** Zero external ORMs or native C++ build steps—uses Node's built-in `DatabaseSync` with WAL mode and foreign keys enabled.
- **PBKDF2 + Constant-Time JWT Auth (`src/auth.js`):** 100,000-iteration PBKDF2 password hashing and `crypto.timingSafeEqual` HS256 JWT signing/verification.
- **Production CRUD Endpoints (`index.js`):** `/health`, `/auth/register`, `/auth/login`, and user-scoped `/api/projects` routes out of the box.

## Quick Start
    npm start
    npm test
