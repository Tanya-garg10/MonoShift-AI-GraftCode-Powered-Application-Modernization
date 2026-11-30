import crypto from 'node:crypto';
import { getDb } from '../../database/db.ts';
import type {
  CreateInvoiceInput,
  InvoiceLineItem,
  InvoiceRecord,
  RevenueSummary,
  TaxCalculationResult,
} from '../types.ts';

const REGIONAL_TAX_RATES: Record<string, number> = {
  'US-CA': 0.0825,
  'US-NY': 0.08875,
  'US-TX': 0.0625,
  'US-WA': 0.065,
  'EU-DE': 0.19,
  'EU-FR': 0.2,
  'UK': 0.2,
  'CA-ON': 0.13,
  'DEFAULT': 0.1,
};

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * BillingModule — CoreBiz Financial & Tax Domain
 * Exposes public static methods compatible with GraftCode Gateway discovery.
 */
export class BillingModule {
  public static async calculateTax(
    subtotal: number,
    regionCode: string = 'DEFAULT'
  ): Promise<TaxCalculationResult> {
    if (typeof subtotal !== 'number' || Number.isNaN(subtotal) || subtotal < 0) {
      throw new Error('Invalid subtotal: must be a non-negative number.');
    }

    const normalizedRegion = (regionCode || 'DEFAULT').trim().toUpperCase();
    const taxRate = REGIONAL_TAX_RATES[normalizedRegion] ?? REGIONAL_TAX_RATES.DEFAULT;
    const cleanSubtotal = roundCurrency(subtotal);
    const taxAmount = roundCurrency(cleanSubtotal * taxRate);
    const totalWithTax = roundCurrency(cleanSubtotal + taxAmount);

    return {
      subtotal: cleanSubtotal,
      regionCode: normalizedRegion,
      taxRate,
      taxAmount,
      totalWithTax,
    };
  }

  public static async createInvoice(input: CreateInvoiceInput): Promise<InvoiceRecord> {
    if (!input || typeof input !== 'object') {
      throw new Error('Invoice input payload is required.');
    }
    const customerName = String(input.customerName ?? '').trim();
    const customerEmail = String(input.customerEmail ?? '').trim();
    if (!customerName || customerName.length < 2) {
      throw new Error('Customer name is required (minimum 2 characters).');
    }
    if (!customerEmail || !customerEmail.includes('@')) {
      throw new Error('A valid customer email address is required.');
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new Error('At least one invoice line item is required.');
    }

    const validatedItems: InvoiceLineItem[] = input.items.map((item, idx) => {
      const qty = Number(item.quantity);
      const price = Number(item.unitPrice);
      if (!item.sku || !item.description) {
        throw new Error(`Line item ${idx + 1} must include sku and description.`);
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error(`Line item ${idx + 1} quantity must be positive.`);
      }
      if (!Number.isFinite(price) || price < 0) {
        throw new Error(`Line item ${idx + 1} unitPrice must be non-negative.`);
      }
      return {
        sku: String(item.sku).trim(),
        description: String(item.description).trim(),
        quantity: Math.floor(qty),
        unitPrice: roundCurrency(price),
      };
    });

    const rawSubtotal = validatedItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const tax = await BillingModule.calculateTax(rawSubtotal, input.regionCode ?? 'DEFAULT');
    const id = `INV-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const currency = (input.currency || 'USD').trim().toUpperCase();
    const createdAt = new Date().toISOString();

    const db = getDb();
    db.prepare(
      `INSERT INTO invoices (id, customer_name, customer_email, items_json, subtotal, tax_rate, tax_amount, total_amount, currency, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      customerName,
      customerEmail,
      JSON.stringify(validatedItems),
      tax.subtotal,
      tax.taxRate,
      tax.taxAmount,
      tax.totalWithTax,
      currency,
      'issued',
      createdAt
    );

    return {
      id,
      customerName,
      customerEmail,
      items: validatedItems,
      subtotal: tax.subtotal,
      taxRate: tax.taxRate,
      taxAmount: tax.taxAmount,
      totalAmount: tax.totalWithTax,
      currency,
      status: 'issued',
      createdAt,
    };
  }

  public static async getInvoice(invoiceId: string): Promise<InvoiceRecord | null> {
    const cleanId = String(invoiceId ?? '').trim();
    if (!cleanId) {
      throw new Error('invoiceId is required.');
    }

    const db = getDb();
    const row = db
      .prepare('SELECT * FROM invoices WHERE id = ?')
      .get(cleanId) as
      | {
          id: string;
          customer_name: string;
          customer_email: string;
          items_json: string;
          subtotal: number;
          tax_rate: number;
          tax_amount: number;
          total_amount: number;
          currency: string;
          status: string;
          created_at: string;
        }
      | undefined;

    if (!row) return null;

    return {
      id: row.id,
      customerName: row.customer_name,
      customerEmail: row.customer_email,
      items: JSON.parse(row.items_json) as InvoiceLineItem[],
      subtotal: row.subtotal,
      taxRate: row.tax_rate,
      taxAmount: row.tax_amount,
      totalAmount: row.total_amount,
      currency: row.currency,
      status: row.status,
      createdAt: row.created_at,
    };
  }

  public static async getRevenueSummary(): Promise<RevenueSummary> {
    const db = getDb();
    const stats = db
      .prepare(
        `SELECT
          COUNT(*) as invoiceCount,
          SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paidCount,
          SUM(CASE WHEN status = 'issued' THEN 1 ELSE 0 END) as issuedCount,
          COALESCE(SUM(subtotal), 0) as totalSubtotal,
          COALESCE(SUM(tax_amount), 0) as totalTaxCollected,
          COALESCE(SUM(total_amount), 0) as totalRevenue
        FROM invoices`
      )
      .get() as {
      invoiceCount: number;
      paidCount: number;
      issuedCount: number;
      totalSubtotal: number;
      totalTaxCollected: number;
      totalRevenue: number;
    };

    const count = Number(stats.invoiceCount) || 0;
    const totalRev = roundCurrency(Number(stats.totalRevenue) || 0);

    return {
      invoiceCount: count,
      paidCount: Number(stats.paidCount) || 0,
      issuedCount: Number(stats.issuedCount) || 0,
      totalSubtotal: roundCurrency(Number(stats.totalSubtotal) || 0),
      totalTaxCollected: roundCurrency(Number(stats.totalTaxCollected) || 0),
      totalRevenue: totalRev,
      averageInvoiceValue: count > 0 ? roundCurrency(totalRev / count) : 0,
      currency: 'USD',
    };
  }
}
