# RXLOG (Microservices + Postgres)

Employer‑friendly rewrite of **rxlog** using a clean microservice architecture with **Node.js**, **Express**, and **Postgres** — packaged for easy local run via **Docker Compose** and ready to showcase on GitHub.

## Why this repo?
- ✅ Clear separation of concerns (books, barcodes, size rules, API gateway)
- ✅ Real Postgres schema, transactions, and seed data
- ✅ Single `docker-compose up --build` to run the full stack
- ✅ Tiny, dependency‑light services that are easy to read
- ✅ Frontend served by the gateway (no CORS pain) — the UI mirrors the original RXLOG behavior

---

## Architecture

```mermaid
flowchart LR
    subgraph Client
      UI["Static UI (Vanilla JS)"]
    end

    UI -- "/api/books/*" --> GW
    UI -- "/api/barcodes/*" --> GW

    subgraph Gateway
      GW["api-gateway (Express)"]
    end

    GW --> BS["books-service"]
    GW --> CS["barcodes-service"]
    CS --> SR["sizerules-service"]

    subgraph Data
      PG[(Postgres)]
    end

    BS --- PG
    CS --- PG
    SR --- PG
```

### Services
- **api-gateway** — serves the UI and proxies `/api/books` and `/api/barcodes` to the right services.
- **books-service** — validates payloads and performs *registration* (computes size prefix via `sizerules-service`, acquires a barcode via `barcodes-service`, then inserts a book).
- **barcodes-service** — exposes `GET /preview-by-size` and `POST /acquire` and manages the **AvailableBarcodes** pool in Postgres using transactions.
- **sizerules-service** — maps `(width, height)` → `prefix` using DB‑driven rules, with a fallback to the most‑populous series in the pool.

---

## Quickstart

### 0) Prereqs
- Docker Desktop or Docker Engine
- (Optional) Node 20+ if you want to run services outside Docker

### 1) Configure
Copy the example environment:
```bash
cp .env.example .env
```

### 2) Run
```bash
docker compose up --build
```
> UI: http://localhost:3000  •  API gateway also on :3000

### 3) Try it
- In the **Register** tab, enter width/height (e.g., `12` × `17.5`) and watch the **live preview** (prefix + first available barcode).
- Click **Create** to register a book. The book will be inserted and the barcode will be removed from the available pool.

---

## Endpoints

- `GET /api/barcodes/preview-by-size?BookWidth=<cm>&BookHeight=<cm>` → `{ prefix, candidate: { Barcode } | null }`
- `POST /api/books` with body:
  ```jsonc
  {
    "author": "Jane Doe",
    "publisher": "Acme Press",
    "pages": 240,
    "width": 12.0,
    "height": 17.5,
    "titleKeywords": [{ "word": "algorithms", "position": 0 }]
  }
  ```
  → `201 Created` with book JSON (including `barcode`)
- `GET /api/books/:id` → Book by id
- `PUT /api/books/:id` → Update basic fields

---

## Database Model

- **books** — core book data (+ JSONB `title_keywords`, status fields, and barcode bookkeeping fields for future jobs).
- **available_barcodes** — the pool of unassigned barcodes with an optional `rank` for priority.
- **size_rules** — width ranges and height “bands” (`lt`, `gt`, `eq`) stored as JSONB; mirrors the logic from your original Mongo implementation.

Seed data lives in `db/init/` and is automatically loaded by the Postgres container on first run.

---

## Local Dev (without Docker)

Each service is self‑contained. In one terminal per service:

```bash
# in ./services/sizerules-service
npm i && POSTGRES_HOST=localhost npm run dev

# in ./services/barcodes-service
npm i && POSTGRES_HOST=localhost npm run dev

# in ./services/books-service
npm i && POSTGRES_HOST=localhost npm run dev

# in ./services/api-gateway
npm i && npm run dev
```

You will need a local Postgres and to load `db/init/*.sql` once. Easiest way:

```bash
createdb rxlog
psql rxlog < db/init/01_schema.sql
psql rxlog < db/init/02_seed.sql
```

---

## CI/CD and GitHub polish (suggested)

- Add **GitHub Actions** to run `docker build` for each service and run a tiny healthcheck.
- Add **CodeQL** or **ESLint** workflow for basic static analysis.
- Add a **badge** section in this README (build status, Docker images).
- Optional **Render/Railway/Fly.io** deploy templates for each service; host the frontend from the gateway.

---

## License

MIT (your choice). Replace this with your preferred license before going public.
