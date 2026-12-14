# ServerPartPicker

A configurator for servers, workstations, homelab machines and AI nodes: a product database plus a rule-based
compatibility engine that re-evaluates the whole build on every change and explains every result as
**compatible**, **warning** or **incompatible**.

Built with Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, PostgreSQL and Prisma 7.

## Quick start

Requirements: [Node.js](https://nodejs.org) 22 or newer (20.19+ also runs the app; the unit tests need 22.12+). Nothing else — no database to install.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. The first run takes a little longer: it creates a local PostgreSQL database in
`.data/postgres` (bundled via the `embedded-postgres` package, listening on localhost only), loads the product
catalogue and featured builds, and starts the app. Later runs reuse the same data. Press Ctrl+C to stop both the app
and the database.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with the bundled database (or your own, see below) |
| `npm start` | Production server; builds first if there is no build yet |
| `npm run build` | Production build (the database is started for prerendering) |
| `npm run db:seed` | Reload the catalogue and featured builds (your own builds are kept) |
| `npm test` | Compatibility-engine unit tests (no database needed) |
| `npm run test:e2e` | Browser walkthrough against a running server (`BASE=http://localhost:3000`, needs Playwright) |
| `npm run typecheck` | TypeScript |

To start over with a fresh database, stop the app and delete the `.data` folder.

### Using your own PostgreSQL

Set `DATABASE_URL` in `.env` (see `.env.example`) and the same commands use that server instead of the bundled one;
migrations and the first seed are applied automatically. PostgreSQL 14 or newer is required, and the `pg_trgm`
extension must be available (it is part of the standard contrib package). The bundled database uses port 54329; set
`SPP_DB_PORT` to change it.

The bundled PostgreSQL refuses to run as the root user. In root-only environments (for example some containers) it
runs as a separate `postgres` user, which must be able to open the project folder; otherwise use `DATABASE_URL`.

## What's in it

**Pages** — home, server builder (`/builder`), parts databases for all ten categories (`/parts/<category>`) with
facet filters, search, sorting and product pages, side-by-side comparison of up to four products (`/compare`),
saved/featured/community builds (`/builds`), read-only shareable build pages (`/builds/<id>`), search, and
documentation (`/docs`, including a rule reference generated from the engine).

**Builder** — category rows, a part chooser that shows the engine's verdict for every candidate (and hides
incompatible ones by default; in replace mode it evaluates the swap), quantities (dual-socket, multi-GPU, DIMM and
drive counts), replace/remove, rename, publish/unlist, duplicate, delete, facility input voltage (120/208/230 V),
AI infrastructure mode, summary (cores, memory and channels, VRAM, storage, network, power, PCIe lanes), PCIe slot
map, memory configuration, power budget and the full compatibility report. Builds save automatically and are
shared by link; editing is limited to the browser that created the build (an httpOnly cookie whose SHA-256 hash is
stored on the build), anyone else can clone it.

**Compatibility engine** (`src/lib/compat`) — 34 independent rules over a shared build context:

- Platform: socket, CPU family support per board including BIOS-update / board-revision requirements, board TDP
  limits, single-socket-only SKUs (EPYC "P") in 2P builds, CPU count vs sockets, mixed CPU models, what a half-populated
  2P board loses, BMC, NUMA notes.
- Memory: generation and module type against board **and** CPU (RDIMM, LRDIMM, 3DS, MRDIMM, UDIMM and SODIMM are never
  treated as interchangeable), mixing, ECC, capacity, population per socket/channel/DPC, effective speed from the
  module, CPU and the board's per-family / per-DPC / per-module-type speed table.
- PCIe: a slot allocator (bounded search) that honours connector widths, slots tied to an absent CPU, x16 ↔ x8/x8
  lane sharing, slot spacing for multi-slot cards when documented, chassis openings and low-profile chassis; plus CPU
  lane budget and bifurcation.
- Physical: board vs chassis form factor and dimensions, blade enclosures, GPU length, cooler height and rack units,
  rack depth.
- Power: load vs capacity at the selected input voltage (server PSU derating, unsupported low-line input), N+1
  redundancy, module family fit, EPS/PCIe/12V-2x6 connector counts (EPS never substituted by PCIe).
- Storage, cooling, networking and accelerators: bays and backplanes, SATA/SAS/NVMe connectivity, expanders needing a
  SAS controller, M.2 lengths; cooler socket and TDP rating, passive GPU airflow; NIC host-link bandwidth and switch
  matching; SXM/OAM modules, mixed GPUs, GeForce licensing, and GPU memory that is **never pooled**.

Unknown specifications are stored as `null`; rules that need them produce a warning saying what could not be
verified instead of assuming a value.

**API** — documented at `/docs#api`: product listing with per-candidate verdicts, product detail, search, stateless
`POST /api/compatibility`, build CRUD and line items, clone, rules, admin import and cache revalidation.

## Data

The seed catalogue (`prisma/data`) holds 168 products from 29 manufacturers. Each records its sources and a
verification status (cross-checked / compiled / incomplete). Specifications favour correctness over breadth: values
that could not be verified are left `null`, and part numbers that could not be confirmed are omitted.

**Prices are sample data.** No live retailer feed is connected. Every seeded price belongs to the retailer
"Sample data (not live)", is stored with `isSample = true`, and is labelled **Sample** wherever it appears.
Manufacturer list prices (e.g. AMD/Intel 1ku pricing) are shown separately as list prices.

## Pricing integration

`src/lib/pricing/provider.ts` defines the `PriceProvider` interface. A CSV provider is included for prices you
collect yourself (`docs/prices.example.csv` shows the columns; rows with a price of 0 are skipped):

```bash
PRICE_CSV=./prices.csv npm run prices:sync
```

If the app is running, also set `APP_URL` and `ADMIN_TOKEN` so the sync can refresh its cached catalogue;
otherwise cached pages pick up the new prices within a few hours or on the next restart.

Offers from non-sample providers are shown without the Sample label and link to the retailer. Implement
`PriceProvider` for a retailer or distributor API to automate this.

## Adding products

Set `ADMIN_TOKEN` (16+ characters) and POST to `/api/admin/products`:

```bash
curl -X POST http://localhost:3000/api/admin/products \
  -H "authorization: Bearer $ADMIN_TOKEN" -H 'content-type: application/json' \
  -d @products.json
```

Each product needs a category, `specs` matching that category's schema in `src/lib/domain/specs.ts`, a
`specStatus` and at least one source. If any product fails validation, nothing is written. The catalogue cache is
revalidated after a successful import. For bulk additions you can also extend `prisma/data/*.ts` and re-run the seed.

## Project layout

```
prisma/            schema, migrations, seed data (prisma/data) and seed script
src/lib/domain     categories, enums, zod spec schemas (single source of truth for product data)
src/lib/compat     compatibility engine: context, PCIe allocator, power and memory models, rules, tests
src/lib/catalog    listing filters/facets, table columns, spec sheets, search text
src/lib/server     database access, builds service, owner cookies, API helpers (server only)
src/lib/pricing    price provider interface and CSV provider
src/app            pages and API route handlers
src/components     UI components (builder, part picker, report panels, layout)
scripts            price sync, end-to-end walkthrough
```

## Limitations

- Vendor qualified-vendor lists (QVLs) are not modelled per part number; the engine flags where a QVL check is still needed.
- Slot spacing is modelled only for boards whose layout is documented in the data; otherwise multi-slot GPUs produce a warning.
- Lane sharing between M.2/MCIO connectors and slots is modelled only for x16 ↔ x8/x8 slot pairs.
- Power figures are estimates of maximum sustained draw, not measurements.
- Prices in this installation are sample data.
