import { BillingModule } from '../billing/BillingModule.ts';
import { InventoryModule } from '../inventory/InventoryModule.ts';
import { NotificationModule } from '../notifications/NotificationModule.ts';
import type { InvoiceRecord } from '../types.ts';

export interface MonolithOrderInput {
  customerName: string;
  customerEmail: string;
  sku: string;
  quantity: number;
  regionCode?: string;
}

export interface MonolithOrderResult {
  invoice: InvoiceRecord;
  remainingStock: number;
  notificationId: string;
  executedAs: 'CoreBizMonolith';
}

/**
 * CoreBizMonolith — Represents the original tightly coupled monolithic application
 * before module extraction via GraftCode.
 *
 * Notice how Billing, Inventory, and Notifications are invoked directly in-process
 * within a single coupled transaction boundary.
 */
export class CoreBizMonolith {
  public static readonly applicationName = 'CoreBiz';
  public static readonly architectureStyle = 'Tightly Coupled Monolith';

  public static async processOrder(input: MonolithOrderInput): Promise<MonolithOrderResult> {
    const availability = await InventoryModule.checkAvailability(input.sku, input.quantity);
    if (!availability.available) {
      throw new Error(
        `Monolith order aborted: insufficient stock for ${input.sku} (available ${availability.currentStock}, requested ${input.quantity}).`
      );
    }

    const report = await InventoryModule.getInventoryReport();
    const item = report.items.find((i) => i.sku === input.sku.trim().toUpperCase());
    if (!item) {
      throw new Error(`SKU ${input.sku} not found.`);
    }

    const updatedStock = await InventoryModule.removeStock(item.sku, input.quantity);

    const invoice = await BillingModule.createInvoice({
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      regionCode: input.regionCode ?? 'US-CA',
      items: [
        {
          sku: item.sku,
          description: item.name,
          quantity: input.quantity,
          unitPrice: item.unitPrice,
        },
      ],
    });

    const notification = await NotificationModule.sendNotification({
      recipient: input.customerEmail,
      channel: 'email',
      subject: `Order Confirmed: ${invoice.id}`,
      message: `Invoice ${invoice.id} for ${input.quantity}x ${item.name} ($${invoice.totalAmount.toFixed(2)}) has been issued.`,
      metadata: { invoiceId: invoice.id, sku: item.sku },
    });

    return {
      invoice,
      remainingStock: updatedStock.quantity,
      notificationId: notification.id,
      executedAs: 'CoreBizMonolith',
    };
  }
}
