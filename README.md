# MonoShift AI — Modernize Without Rewriting

**Track:** PS31 – Application Modernization  
**Hackathon:** Build with GraftCode

MonoShift AI demonstrates how a tightly coupled monolithic business application (**CoreBiz**) can be incrementally modularized into independently executable services using **GraftCode Gateway** and **GraftConfig**—without rewriting business logic, inventing manual REST/gRPC wrappers, or altering method signatures.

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
   npm install
   ```
2. Copy `.env.example` to `.env` and set required secrets (`GEMINI_API_KEY` for AI Architecture Advisor, plus optional `GC_PROJECT_KEY` and `GRAFT_GATEWAY_URL` for remote GraftCode Gateway execution).
3. Start the full-stack development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`, click **Launch Workspace**, and sign in or use **Launch Demo Workspace** (authenticated via server-side scrypt/SQLite sessions).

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
npm run lint
npm run build
```

---

## 7. Screenshots

- **Landing Page**: Hero transformation visual (`Modernize Without Rewriting.`), CoreBiz Before/After comparison, and three-step workflow.
- **Dashboard & Monolith Analyzer**: Real-time KPIs, Recharts latency telemetry, and interactive React Flow coupling graph.
- **GraftCode Integration Center**: Live Gateway handshake tester, `GraftConfig` per-module mode switcher, and secure environment checklist.
- **Architecture Visualizer & Execution Playground**: Animated Before/After topology and side-by-side Local vs. Remote parity runner.

---

## 8. Deployment Instructions

1. Build the production frontend bundle:
   ```bash
   npm run build
   ```
2. Set production environment variables on your server/container (`PORT=3000`, `NODE_ENV=production`, `GEMINI_API_KEY`, `GC_PROJECT_KEY`, `GRAFT_GATEWAY_URL`).
3. Start the production server:
   ```bash
   npm start
   ```

---

## 9. Limitations & Future Scope

- **Current Limitation**: Remote microservice execution requires a reachable GraftCode Gateway (`gg`) instance, a valid `GC_PROJECT_KEY`, and an installed generated `@graft/*` client package. When unconfigured, MonoShift AI runs fully in local mode and marks remote execution as pending.
- **Future Scope**: Automated CI/CD pipeline generation for multi-language Graft publishing (.NET/Python/Node polyglot receivers), distributed OpenTelemetry trace correlation across Hypertube calls, and automated database schema splitting per extracted module.
