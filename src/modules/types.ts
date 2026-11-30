export type ModuleName = 'BillingModule' | 'InventoryModule' | 'NotificationModule';
export type ExecutionMode = 'local' | 'remote';

export interface InvoiceLineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateInvoiceInput {
  customerName: string;
  customerEmail: string;
  items: InvoiceLineItem[];
  regionCode?: string;
  currency?: string;
}

export interface TaxCalculationResult {
  subtotal: number;
  regionCode: string;
  taxRate: number;
  taxAmount: number;
  totalWithTax: number;
}

export interface InvoiceRecord {
  id: string;
  customerName: string;
  customerEmail: string;
  items: InvoiceLineItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface RevenueSummary {
  invoiceCount: number;
  paidCount: number;
  issuedCount: number;
  totalSubtotal: number;
  totalTaxCollected: number;
  totalRevenue: number;
  averageInvoiceValue: number;
  currency: string;
}

export interface InventoryItem {
  sku: string;
  name: string;
  category: string;
  quantity: number;
  reorderThreshold: number;
  unitPrice: number;
  updatedAt: string;
}

export interface AvailabilityResult {
  sku: string;
  name: string;
  available: boolean;
  currentStock: number;
  requiredQuantity: number;
  shortfall: number;
  belowReorderThreshold: boolean;
}

export interface InventoryReport {
  totalSkus: number;
  totalUnits: number;
  totalValuation: number;
  lowStockItems: InventoryItem[];
  items: InventoryItem[];
  generatedAt: string;
}

export interface SendNotificationInput {
  recipient: string;
  channel: 'email' | 'slack' | 'webhook' | 'sms';
  subject: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationRecord {
  id: string;
  recipient: string;
  channel: string;
  subject: string;
  message: string;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ExecutionMetadata {
  executionId: string;
  moduleName: ModuleName;
  methodName: string;
  mode: ExecutionMode;
  durationMs: number;
  gatewayHost: string | null;
  executedAt: string;
  viaGraftPackage?: string | null;
}

export interface ExecutionResponse<T = unknown> {
  ok: boolean;
  result?: T;
  error?: string;
  errorCode?: string;
  meta: ExecutionMetadata;
}
