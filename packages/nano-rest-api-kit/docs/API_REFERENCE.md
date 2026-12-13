# API Reference
- `GET /` — Interactive Playground UI
- `GET /health` — Server status & version
- `POST /auth/token` — Issue HS256 JWT (`{"clientId":"acme"}`)
- `GET /api/items` — List items (`?status=&search=&limit=&offset=`)
- `POST /api/items` — Create item (`{"name":"Webhook"}`)
