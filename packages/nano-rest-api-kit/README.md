# Nano REST API Starter Kit

Zero-dependency Node.js REST API boilerplate built with native `node:http` and `node:crypto`.

## Quick Start
1. Copy `.env.example` to `.env` and set your `JWT_SECRET`.
2. Start the server: `npm start`
3. Run tests: `npm test`

## Endpoints
- `GET /health` — Service health & uptime check
- `POST /auth/token` — Issue signed HS256 JWT (`{"clientId": "acme"}`)
- `GET /api/items` — List protected items (requires `Authorization: Bearer <token>`)
- `POST /api/items` — Create item (`{"name": "My Resource"}`)
