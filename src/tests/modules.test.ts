import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDb, initDatabase } from '../database/db.ts';
import { BillingModule } from '../modules/billing/BillingModule.ts';
import { CoreBizMonolith } from '../modules/corebiz/CoreBizMonolith.ts';
import { InventoryModule } from '../modules/inventory/InventoryModule.ts';
import { NotificationModule } from '../modules/notifications/NotificationModule.ts';

describe('CoreBiz Business Modules (Unit Tests)', () => {
  beforeEach(() => {
    initDatabase(':memory:');
  });

  afterEach(() => {
    closeDb();
  });

  describe('BillingModule', () => {
    it('calculates regional tax deterministically', async () => {
      const ca = await BillingModule.calculateTax(1000, 'US-CA');
      expect(ca.taxRate).toBe(0.0825);
      expect(ca.taxAmount).toBe(82.5);
      expect(ca.totalWithTax).toBe(1082.5);

      const de = await BillingModule.calculateTax(500, 'EU-DE');
      expect(de.taxRate).toBe(0.19);
      expect(de.totalWithTax).toBe(595);
    });

    it('rejects negative subtotals', async () => {
      await expect(BillingModule.calculateTax(-10, 'US-CA')).rejects.toThrow(/non-negative/);
    });

    it('creates and retrieves an invoice in SQLite', async () => {
      const created = await BillingModule.createInvoice({
        customerName: 'Cobalt Telemetry Inc',
        customerEmail: 'ap@cobalt-telemetry.io',
        regionCode: 'US-NY',
        items: [
          { sku: 'SKU-1001', description: 'Compute Node', quantity: 2, unitPrice: 1200 },
        ],
      });

      expect(created.id).toMatch(/^INV-/);
      expect(created.subtotal).toBe(2400);
      expect(created.taxAmount).toBe(213);
      expect(created.totalAmount).toBe(2613);

      const fetched = await BillingModule.getInvoice(created.id);
      expect(fetched).not.toBeNull();
      expect(fetched?.customerName).toBe('Cobalt Telemetry Inc');
      expect(fetched?.totalAmount).toBe(2613);
    });

    it('computes aggregated revenue summary', async () => {
      const summary = await BillingModule.getRevenueSummary();
      expect(summary.invoiceCount).toBeGreaterThanOrEqual(5);
      expect(summary.totalRevenue).toBeGreaterThan(0);
    });
  });

  describe('InventoryModule', () => {
    it('checks stock availability accurately', async () => {
      const ok = await InventoryModule.checkAvailability('SKU-1001', 10);
      expect(ok.available).toBe(true);
      expect(ok.shortfall).toBe(0);

      const tooMany = await InventoryModule.checkAvailability('SKU-1004', 20);
      expect(tooMany.available).toBe(false);
      expect(tooMany.shortfall).toBe(14);
      expect(tooMany.belowReorderThreshold).toBe(true);
    });

    it('adds and removes stock while preventing negative stock', async () => {
      const added = await InventoryModule.addStock('SKU-9001', 15, {
        name: 'Test Switch',
        unitPrice: 250,
      });
      expect(added.quantity).toBe(15);

      const removed = await InventoryModule.removeStock('SKU-9001', 5);
      expect(removed.quantity).toBe(10);

      await expect(InventoryModule.removeStock('SKU-9001', 25)).rejects.toThrow(/Insufficient stock/);
    });

    it('builds inventory valuation report', async () => {
      const report = await InventoryModule.getInventoryReport();
      expect(report.totalSkus).toBeGreaterThanOrEqual(6);
      expect(report.totalValuation).toBeGreaterThan(0);
    });
  });

  describe('NotificationModule', () => {
    it('persists and queries notification history', async () => {
      const sent = await NotificationModule.sendNotification({
        recipient: 'alerts@corebiz.io',
        channel: 'slack',
        subject: 'Stock Alert',
        message: 'SKU-1004 requires replenishment.',
      });
      expect(sent.id).toMatch(/^NTF-/);
      expect(sent.status).toBe('delivered');

      const history = await NotificationModule.getNotificationHistory(10, 'slack');
      expect(history.some((n) => n.id === sent.id)).toBe(true);
    });

    it('rejects unsupported notification channels', async () => {
      await expect(
        NotificationModule.sendNotification({
          recipient: 'user@example.com',
          channel: 'fax' as never,
          subject: 'Test',
          message: 'Test body',
        })
      ).rejects.toThrow(/Unsupported notification channel/);
    });
  });

  describe('CoreBizMonolith', () => {
    it('processes a tightly coupled order across all three modules', async () => {
      const before = await InventoryModule.checkAvailability('SKU-1001', 1);
      const order = await CoreBizMonolith.processOrder({
        customerName: 'Aether Dynamics',
        customerEmail: 'orders@aether.dev',
        sku: 'SKU-1001',
        quantity: 2,
        regionCode: 'US-CA',
      });

      expect(order.executedAs).toBe('CoreBizMonolith');
      expect(order.remainingStock).toBe(before.currentStock - 2);
      expect(order.invoice.id).toMatch(/^INV-/);
      expect(order.notificationId).toMatch(/^NTF-/);
    });
  });
});
