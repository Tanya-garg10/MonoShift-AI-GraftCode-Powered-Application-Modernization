import { getGraftConfigSnapshot } from '../core/config/graftConfig.ts';
import type { ModuleName } from '../modules/types.ts';

export interface MethodDescriptor {
  name: string;
  signature: string;
  description: string;
  sampleArgs: unknown[];
}

export interface ModuleAnalysis {
  moduleName: ModuleName;
  domain: string;
  sourcePath: string;
  extracted: boolean;
  executionMode: 'local' | 'remote';
  couplingScore: number;
  extractionPriority: number;
  priorityLabel: 'High (Extract First)' | 'Medium (Phase 2)' | 'Complex (Phase 3)';
  rationale: string;
  dependencies: {
    tables: string[];
    internalImports: string[];
    inboundCallers: string[];
  };
  methods: MethodDescriptor[];
}

export interface DependencyEdge {
  id: string;
  source: string;
  target: string;
  relationship: string;
  couplingWeight: number;
}

export interface MonolithAnalysisReport {
  applicationName: string;
  monolithEntry: string;
  totalModules: number;
  extractedModules: number;
  remoteModules: number;
  averageCouplingScore: number;
  dependencyReductionPct: number;
  modules: ModuleAnalysis[];
  edges: DependencyEdge[];
}

const STATIC_MODULE_CATALOG: Array<Omit<ModuleAnalysis, 'extracted' | 'executionMode' | 'couplingScore' | 'extractionPriority'>> = [
  {
    moduleName: 'NotificationModule',
    domain: 'Customer & Ops Dispatch',
    sourcePath: 'src/modules/notifications/NotificationModule.ts',
    priorityLabel: 'High (Extract First)',
    rationale:
      'Zero outbound dependencies on Billing or Inventory tables. Stateless event dispatch makes it the lowest-risk extraction target with immediate operational isolation.',
    dependencies: {
      tables: ['notifications'],
      internalImports: ['database/db.ts'],
      inboundCallers: ['CoreBizMonolith'],
    },
    methods: [
      {
        name: 'sendNotification',
        signature: 'sendNotification(input: SendNotificationInput): Promise<NotificationRecord>',
        description: 'Validates channel and persists outbound customer or operations notification.',
        sampleArgs: [
          {
            recipient: 'ops@corebiz.io',
            channel: 'slack',
            subject: 'Module Extraction Health Check',
            message: 'NotificationModule executed cleanly via GraftConfig boundary.',
          },
        ],
      },
      {
        name: 'getNotificationHistory',
        signature: 'getNotificationHistory(limit?: number, channel?: string): Promise<NotificationRecord[]>',
        description: 'Queries recent notification dispatches with optional channel filter.',
        sampleArgs: [10],
      },
    ],
  },
  {
    moduleName: 'BillingModule',
    domain: 'Financial & Tax Ledger',
    sourcePath: 'src/modules/billing/BillingModule.ts',
    priorityLabel: 'Medium (Phase 2)',
    rationale:
      'Self-contained tax calculation and invoice persistence, invoked by CoreBizMonolith during order checkout. Strong candidate for isolated scaling via GraftCode Gateway.',
    dependencies: {
      tables: ['invoices'],
      internalImports: ['database/db.ts'],
      inboundCallers: ['CoreBizMonolith'],
    },
    methods: [
      {
        name: 'calculateTax',
        signature: 'calculateTax(subtotal: number, regionCode?: string): Promise<TaxCalculationResult>',
        description: 'Computes regional tax rate, tax amount, and total with deterministic rounding.',
        sampleArgs: [2450, 'US-CA'],
      },
      {
        name: 'createInvoice',
        signature: 'createInvoice(input: CreateInvoiceInput): Promise<InvoiceRecord>',
        description: 'Validates line items, computes regional tax, and stores a new invoice record.',
        sampleArgs: [
          {
            customerName: 'Apex Cloud Infrastructure',
            customerEmail: 'billing@apexcloud.dev',
            regionCode: 'US-NY',
            items: [
              { sku: 'SKU-1001', description: 'Enterprise Compute Node', quantity: 2, unitPrice: 1240 },
            ],
          },
        ],
      },
      {
        name: 'getInvoice',
        signature: 'getInvoice(invoiceId: string): Promise<InvoiceRecord | null>',
        description: 'Fetches a persisted invoice record by invoice identifier.',
        sampleArgs: ['INV-2026-001'],
      },
      {
        name: 'getRevenueSummary',
        signature: 'getRevenueSummary(): Promise<RevenueSummary>',
        description: 'Aggregates invoice totals, tax collected, and paid/issued counts.',
        sampleArgs: [],
      },
    ],
  },
  {
    moduleName: 'InventoryModule',
    domain: 'Warehouse & SKU Control',
    sourcePath: 'src/modules/inventory/InventoryModule.ts',
    priorityLabel: 'Complex (Phase 3)',
    rationale:
      'Highest transactional contention during stock deduction. Extracting third allows atomic stock invariants to be verified alongside BillingModule.',
    dependencies: {
      tables: ['inventory_items'],
      internalImports: ['database/db.ts'],
      inboundCallers: ['CoreBizMonolith'],
    },
    methods: [
      {
        name: 'checkAvailability',
        signature: 'checkAvailability(sku: string, requiredQuantity?: number): Promise<AvailabilityResult>',
        description: 'Checks available quantity and reorder threshold state for a given SKU.',
        sampleArgs: ['SKU-1001', 5],
      },
      {
        name: 'addStock',
        signature: 'addStock(sku: string, quantity: number, metadata?: object): Promise<InventoryItem>',
        description: 'Increments stock for an existing SKU or registers a new SKU.',
        sampleArgs: ['SKU-1004', 10],
      },
      {
        name: 'removeStock',
        signature: 'removeStock(sku: string, quantity: number): Promise<InventoryItem>',
        description: 'Safely decrements stock while enforcing non-negative inventory constraints.',
        sampleArgs: ['SKU-1005', 2],
      },
      {
        name: 'getInventoryReport',
        signature: 'getInventoryReport(): Promise<InventoryReport>',
        description: 'Generates full warehouse valuation, unit totals, and low-stock alerts.',
        sampleArgs: [],
      },
    ],
  },
];

export class AnalyzerService {
  public static getMonolithAnalysis(): MonolithAnalysisReport {
    const config = getGraftConfigSnapshot();

    const modules: ModuleAnalysis[] = STATIC_MODULE_CATALOG.map((catalog) => {
      const state = config.modules.find((m) => m.moduleName === catalog.moduleName);
      return {
        ...catalog,
        extracted: state?.extracted ?? false,
        executionMode: state?.executionMode ?? 'local',
        couplingScore: state?.couplingScore ?? 0.5,
        extractionPriority: state?.extractionPriority ?? 3,
      };
    }).sort((a, b) => a.extractionPriority - b.extractionPriority);

    const extractedCount = modules.filter((m) => m.extracted).length;
    const remoteCount = modules.filter((m) => m.executionMode === 'remote').length;
    const avgCoupling =
      Math.round(
        (modules.reduce((acc, m) => acc + m.couplingScore, 0) / modules.length) * 100
      ) / 100;

    // Dependency reduction reflects extracted boundaries via GraftConfig + remote decoupling
    const dependencyReductionPct = Math.round(
      ((extractedCount * 24 + remoteCount * 9) / 100) * 100
    );

    const edges: DependencyEdge[] = [
      {
        id: 'e-core-billing',
        source: 'CoreBizMonolith',
        target: 'BillingModule',
        relationship: 'processOrder → createInvoice',
        couplingWeight: 0.58,
      },
      {
        id: 'e-core-inventory',
        source: 'CoreBizMonolith',
        target: 'InventoryModule',
        relationship: 'processOrder → removeStock',
        couplingWeight: 0.72,
      },
      {
        id: 'e-core-notifications',
        source: 'CoreBizMonolith',
        target: 'NotificationModule',
        relationship: 'processOrder → sendNotification',
        couplingWeight: 0.24,
      },
      {
        id: 'e-billing-db',
        source: 'BillingModule',
        target: 'SQLite:invoices',
        relationship: 'Read/Write Ledger',
        couplingWeight: 0.4,
      },
      {
        id: 'e-inv-db',
        source: 'InventoryModule',
        target: 'SQLite:inventory_items',
        relationship: 'Transactional Stock',
        couplingWeight: 0.65,
      },
      {
        id: 'e-notif-db',
        source: 'NotificationModule',
        target: 'SQLite:notifications',
        relationship: 'Append Audit Log',
        couplingWeight: 0.2,
      },
    ];

    return {
      applicationName: 'CoreBiz',
      monolithEntry: 'src/modules/corebiz/CoreBizMonolith.ts',
      totalModules: modules.length,
      extractedModules: extractedCount,
      remoteModules: remoteCount,
      averageCouplingScore: avgCoupling,
      dependencyReductionPct: Math.min(96, dependencyReductionPct),
      modules,
      edges,
    };
  }
}
