RestaurantBot MVP Skeleton

Overview

- API: Fastify-based REST (multi-tenant) with ETag/If-None-Match and short cache per restaurant.
- Schemas: JSON Schema for menus, build_order, and events; CLI validator with ajv.
- Widget: Lightweight Web Component stub with i18n hook and quick replies.
- Data: Example menu (ES/GL/EN) under data/menus.
- Ops: docker-compose (API + Redis + Qdrant optional), API Dockerfile, .env.example.

Quick Start

1) API env
- Copy `.env.example` to `.env` in `api/` and adjust `ALLOWED_ORIGINS`, `PORT`, `CACHE_TTL_SECONDS`.

2) Install deps
- From `api/` and `tools/` run `npm install`. (Widget is a no-build vanilla file for now.)

3) Run
- `npm run dev` in `api/` to start the server on `http://localhost:3000`.

4) Try endpoints
- `GET /menus/:restaurantId` (e.g. `a_coruña_tapas`) with optional `If-None-Match`.
- `POST /invalidate/:restaurantId` to bust cache.
- `POST /events` accepts telemetry payloads.
- Tools (function-calling helpers): `POST /tools/search_menu`, `POST /tools/check_diet`, `POST /tools/get_specials`.
- Gateway (guardrails + RAG stub): `POST /gateway/suggest`.
  - Status: `GET /status/health` (200), `GET /status/ready` (200/503).
  - RAG search: `POST /rag/search` (usa Qdrant si está configurado).

5) Validate a menu file
- `node tools/validate-menu.js data/menus/a_coruña_tapas.json` (requires deps in `tools/`).

Structure

- api/
  - src/
    - server.js
    - routes/{menus,events,orders,admin,tools,gateway,rag,status}.js
    - lib/{cache,etag,menuLoader,tenants}.js
    - schemas/{build_order.json,event.json,search_menu.json,check_diet.json,get_specials.json,gateway_suggest.json}
    - gateway/{rag.js,embeddings.js,guardrails.js,indexer.js}
  - package.json, .env.example, Dockerfile
- schemas/
  - menu.schema.json
- data/
  - menus/{a_coruña_tapas.json,pizzeria_mare.json,bar_sanse_tapas.json}
- tools/
  - validate-menu.js
  - validate-all-menus.js
- widget/
  - widget.min.js
- docker-compose.yml
- openapi.yaml

Notes

- Redis is optional; the API falls back to in-memory TTL cache when `REDIS_URL` is not set or `ioredis` is unavailable.
- Menus are loaded from `data/menus/{restaurantId}.json`. In production, connect storage and/or admin panel.
- CORS is restricted by `ALLOWED_ORIGINS` (comma-separated list).
- Tenants: configure per-restaurant settings in `api/src/config/tenants.json`:
  - `restaurantId`, `allowedOrigins[]`, `invalidateKey` (Bearer), `rateLimit {max,window}`.
  - Origins from all tenants are allowed for CORS (union).
- Invalidation auth: `POST /invalidate/:restaurantId` requires `Authorization: Bearer <invalidateKey>`.
- Telemetry: `POST /events` appends JSONL under `data/events/{restaurantId}.jsonl`.
  - GC: run `npm run telemetry:gc` (uses `TELEMETRY_RETENTION_DAYS` env or `30` by default).
  - Files are compacted in-place, keeping only recent events.

Admin endpoints

- `GET /tenants/{restaurantId}`: returns safe tenant config (needs `Authorization: Bearer <invalidateKey>`).
- `POST /invalidate/{restaurantId}`: clears cached menu for the tenant (requires Bearer).

Embed the widget

Add this to your menu page (replace `apiBase`/`restaurantId`):

<script src="/widget/widget.min.js" defer></script>
<script>
  window.MenuBot = window.MenuBot || {};
  MenuBot.init({
    apiBase: 'http://localhost:3000',
    restaurantId: 'a_coruña_tapas',
    locale: navigator.language.startsWith('gl') ? 'gl' : (navigator.language.startsWith('en') ? 'en' : 'es'),
    consent: { analytics: true }
  });
</script>

Widget flow

- Set party size, share style and budget with quick chips.
- Tap “Sugerencias” to fetch `/gateway/suggest` with your profile and filters.
- Add items (+) to the cart; adjust quantities inline.
 - Configure modifiers per item (e.g., extra sauce) before adding; they’re sent to `/orders`.
- Tap “Calcular total” to call `/orders` and display the priced summary.
- Switch order mode (Dine-in/Takeaway) in the header; it’s included in constraints.
- If there are issues (stock/diet/availability), see them in “Avisos” and click “Alternativas” to get compatible options from `/tools/search_menu`.
- State is persisted per restaurant in `localStorage` (profile and cart) and restored automatically.

RAG (Qdrant) quickstart

- Enable Qdrant in `docker-compose.yml` and set in `api/.env`:
  - `QDRANT_URL=http://localhost:6333`
  - `EMBEDDINGS_PROVIDER=stub` (o `openai` si configuras `OPENAI_API_KEY`)
  - `EMBEDDINGS_DIM=128` (debe coincidir con la colección)
- Install deps in `api/`: `npm install`
- Index a menu: `npm run index:menu -- a_coruña_tapas`
- Index all tenants with rag=true: `npm run seed:tenants`
- Search: POST `/rag/search` con `{"restaurantId":"a_coruña_tapas","query":"patatas"}`
