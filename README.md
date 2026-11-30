# MonoShift AI — Modernize Without Rewriting

**Track:** PS31 – Application Modernization  
**Hackathon:** Build with GraftCode

A full-stack demo platform that shows how a tightly coupled monolithic business application (**CoreBiz**) can be incrementally modularized into independently executable services using **GraftCode Gateway** and **GraftConfig**—without rewriting business logic, inventing manual REST/gRPC wrappers, or altering method signatures.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Tailwind CSS 4, Recharts, React Flow (`@xyflow/react`), Motion |
| Backend | Express 4, `tsx` runtime |
| Database | SQLite via `better-sqlite3` |
| AI | `@google/genai` (Gemini Architecture Advisor) |
| Build / Test | Vite 8, Vitest |

## Prerequisites

- **Node.js** 20+ (or **Bun** — the repo ships a `bun.lock`)
- A **Gemini API key** (`GEMINI_API_KEY`) for the AI Architecture Advisor
- *(Optional)* A running **GraftCode Gateway (`gg`)** instance plus `GC_PROJECT_KEY` and `GRAFT_GATEWAY_URL` for remote execution mode

---

## 1. PS31 Problem Statement Alignment

Legacy enterprise monoliths suffer from shared deployment boundaries, high coupling between business domains, and risky all-or-nothing rewrites. MonoShift AI solves **PS31 – Application Modernization** by showing:

1. **Zero-Rewrite Extraction**: Existing CoreBiz modules (`BillingModule`, `InventoryModule`, `NotificationModule`) expose `public static` TypeScript methods directly compatible with GraftCode Gateway (`gg`).
2. **Configuration-Driven Routing (`GraftConfig`)**: Switching a module between in-process local execution and remote microservice execution happens purely through `GraftConfig` without changing caller signatures.
3. **Honest Runtime Parity & Telemetry**: Side-by-side Local vs. Remote comparison measures real latency, logs every execution to SQLite, and transparently reports missing Gateway credentials (`GC_PROJECT_KEY`) or generated `@graft/*` packages rather than simulating fake remote calls.

---

## 2. Architecture Diagrams

### Before: Tightly Coupled CoreBiz Monolith
```
+-------------------------------------------------------------+
|                   CoreBizMonolith.ts                        |
|                    processOrder()                           |
|                                                             |
|   +-----------------+   +---------------+   +------------+  |
|   | BillingModule   |   | InventoryMod  |   | NotifMod   |  |
|   +--------+--------+   +-------+-------+   +-----+------+  |
|            |                    |                 |         |
|            +--------------------+-----------------+         |
|                                 v                           |
|                        Shared SQLite DB                     |
+-------------------------------------------------------------+
```

### After: GraftConfig + GraftCode Gateway Modular Services
```
+--------------------+      +-------------------+
|  Core Application  | ---> |    GraftConfig    |
| (ExecutionRouter)  |      | host / mode switch|
+--------------------+      +---------+---------+
                                      |
              +-----------------------+-----------------------+
              | (mode = local)                                | (mode = remote)
              v                                               v
  +-----------------------+                      +--------------------------+
  | LocalExecutionAdapter |                      | GraftCode Gateway (gg)   |
  | (In-Process Static)   |                      | Hypertube + @graft/*     |
  +-----------+-----------+                      +------------+-------------+
              |                                               |
              +-----------------------+-----------------------+
                                      v
         +-----------------+  +-----------------+  +--------------------+
         | BillingModule   |  | InventoryModule |  | NotificationModule |
         +-----------------+  +-----------------+  +--------------------+
```

---

## 3. Original Monolith vs. Extracted Modules

### Original Monolith (`src/modules/corebiz/CoreBizMonolith.ts`)
`CoreBizMonolith.processOrder()` orchestrates inventory verification, stock deduction, invoice creation with regional tax calculation, and customer notification inside a single tightly coupled in-process boundary.

### Extracted Business Modules
Every module exposes **GraftCode-compatible `public static async` methods** backed by persistent SQLite storage:

1. **`BillingModule`** (`src/modules/billing/BillingModule.ts`)
   - `calculateTax(subtotal, regionCode?)`
   - `createInvoice(input)`
   - `getInvoice(invoiceId)`
   - `getRevenueSummary()`
2. **`InventoryModule`** (`src/modules/inventory/InventoryModule.ts`)
   - `addStock(sku, quantity, metadata?)`
   - `removeStock(sku, quantity)`
   - `checkAvailability(sku, requiredQuantity?)`
   - `getInventoryReport()`
3. **`NotificationModule`** (`src/modules/notifications/NotificationModule.ts`)
   - `sendNotification(input)`
   - `getNotificationHistory(limit?, channel?)`

---

## 4. GraftCode Integration & Generated Package Setup

MonoShift AI separates local execution and remote GraftCode Gateway execution behind a shared interface (`src/core/execution/ExecutionRouter.ts`):

- **Local Adapter (`LocalExecutionAdapter`)**: Invokes `BillingModule`, `InventoryModule`, and `NotificationModule` directly in-process.
- **Remote Adapter (`RemoteGraftExecutionAdapter` in `src/graftcode/GraftGatewayAdapter.ts`)**:
  - Checks server-side environment variables (`GC_PROJECT_KEY`, `GRAFT_GATEWAY_URL`) and scans `node_modules/@graft/*` for an installed generated Graft package.
  - Configures official `GraftConfig.host` and `GraftConfig.stateless` properties on the generated package and invokes the remote static methods over Hypertube.
  - **Honest Failure Guarantee**: If `GC_PROJECT_KEY`, `GRAFT_GATEWAY_URL`, or the generated `@graft/*` package is missing, the adapter throws `GraftConfigurationError` (`GRAFT_NOT_CONFIGURED`) and never fabricates remote success.

### Connecting a Real GraftCode Gateway Instance
1. **Start GraftCode Gateway (`gg`)** pointing to your module(s):
   ```bash
   gg ./src/modules/billing/BillingModule.ts --port 80
   ```
2. **Install your generated `@graft/*` client package** from the GraftCode Vision portal:
   ```bash
   npm install --registry https://grft.dev/<your-registry-key> @graft/<your-package>
   ```
3. **Configure server environment variables** (never commit `.env` or expose `GC_PROJECT_KEY` in client code):
   ```bash
   GC_PROJECT_KEY="<your-graftcode-vision-jwt>"
   GRAFT_GATEWAY_URL="wss://your-gateway-host/ws"
   GRAFT_CONFIG_MODE="remote"
   GRAFT_PACKAGE_NAME="@graft/<your-package>"
   ```

---

## 5. Environment & Local Setup

1. Install dependencies:
   ```bash
   bun install        # or: npm install
   ```
2. Copy `.env.example` to `.env` and fill in the values:
   - `GEMINI_API_KEY` — required for the AI Architecture Advisor.
   - `APP_URL` — the URL where the app is hosted (injected automatically on AI Studio / Cloud Run).
   - `GC_PROJECT_KEY`, `GRAFT_GATEWAY_URL`, `GRAFT_CONFIG_MODE`, `GRAFT_PACKAGE_NAME` — optional; only needed for remote GraftCode Gateway execution.

   > Never commit `.env` — it is gitignored. Server-side secrets are never sent to the browser.

3. Start the full-stack development server on port `3000`:
   ```bash
   npm run dev        # tsx server.ts — Express API + Vite middleware
   ```
4. Open `http://localhost:3000`, click **Launch Workspace**, and sign in or use **Launch Demo Workspace** (authenticated via server-side scrypt/SQLite sessions).

The Express server exposes:
- `GET /api/health` — health check
- `/api/auth/*` — session auth routes
- `/api/*` — workspace routes (analyzer, advisor, graftcode, playground, reports)

---

## 6. Test Commands

Run the unit and integration test suite with Vitest:
```bash
npm test
```

Tests verify:
- Business logic & SQLite persistence across `BillingModule`, `InventoryModule`, `NotificationModule`, and `CoreBizMonolith`.
- `ExecutionRouter` method signature preservation in local mode.
- `GraftConfig` dynamic mode switching (`local` ↔ `remote`) and URL validation.
- Honest `GRAFT_NOT_CONFIGURED` reporting when GraftCode credentials are absent, and automatic local-vs-remote parity verification when Gateway credentials and `@graft/*` package are present.

Type-check and production build:
```bash
npm run lint     # tsc --noEmit
npm run build    # vite build → dist/
```

---

## 7. Project Structure

```
├── server.ts                  # Express server: API routes + Vite (dev) / static dist (prod)
├── index.html                 # Vite entry HTML
├── src/
│   ├── client/                # React SPA: pages, components, API client, types
│   ├── core/                  # GraftConfig + ExecutionRouter (local/remote abstraction)
│   ├── database/              # SQLite schema & connection (better-sqlite3)
│   ├── graftcode/             # GraftGatewayAdapter — remote @graft/* execution
│   ├── modules/               # Extracted services: billing, inventory, notifications, corebiz
│   ├── routes/                # Express routers: auth + workspace APIs
│   ├── services/              # Analyzer & Advisor business services
│   └── tests/                 # Vitest unit/integration tests
└── .env.example               # Environment variable template
```

---

## 8. Screenshots

- **Landing Page**: Hero transformation visual (`Modernize Without Rewriting.`), CoreBiz Before/After comparison, and three-step workflow.
- **Dashboard & Monolith Analyzer**: Real-time KPIs, Recharts latency telemetry, and interactive React Flow coupling graph.
- **GraftCode Integration Center**: Live Gateway handshake tester, `GraftConfig` per-module mode switcher, and secure environment checklist.
- **Architecture Visualizer & Execution Playground**: Animated Before/After topology and side-by-side Local vs. Remote parity runner.

---

## 9. Deployment Instructions

1. Build the production frontend bundle:
   ```bash
   npm run build
   ```
2. Set production environment variables on your server/container:
   ```
   NODE_ENV=production
   PORT=3000
   GEMINI_API_KEY=<your-key>
   GC_PROJECT_KEY=<optional>
   GRAFT_GATEWAY_URL=<optional>
   GRAFT_CONFIG_MODE=local
   GRAFT_PACKAGE_NAME=<optional>
   ```
3. Start the production server (`server.ts` serves the static `dist/` bundle when `NODE_ENV=production`, otherwise it runs Vite in middleware mode):
   ```bash
   npm start      # tsx server.ts
   ```

---

## 10. Limitations & Future Scope

- **Current Limitation**: Remote microservice execution requires a reachable GraftCode Gateway (`gg`) instance, a valid `GC_PROJECT_KEY`, and an installed generated `@graft/*` client package. When unconfigured, MonoShift AI runs fully in local mode and marks remote execution as pending.
- **Future Scope**: Automated CI/CD pipeline generation for multi-language Graft publishing (.NET/Python/Node polyglot receivers), distributed OpenTelemetry trace correlation across Hypertube calls, and automated database schema splitting per extracted module.
