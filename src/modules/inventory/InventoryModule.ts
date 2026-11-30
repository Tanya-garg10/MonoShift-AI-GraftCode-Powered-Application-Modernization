import { getDb } from '../../database/db.ts';
import type { AvailabilityResult, InventoryItem, InventoryReport } from '../types.ts';

interface RawInventoryRow {
  sku: string;
  name: string;
  category: string;
  quantity: number;
  reorder_threshold: number;
  unit_price: number;
  updated_at: string;
}

function mapRow(row: RawInventoryRow): InventoryItem {
  return {
    sku: row.sku,
    name: row.name,
    category: row.category,
    quantity: row.quantity,
    reorderThreshold: row.reorder_threshold,
    unitPrice: row.unit_price,
    updatedAt: row.updated_at,
  };
}

/**
 * InventoryModule — CoreBiz Stock & Warehouse Domain
 * Exposes public static methods compatible with GraftCode Gateway discovery.
 */
export class InventoryModule {
  public static async addStock(
    sku: string,
    quantity: number,
    metadata?: { name?: string; category?: string; unitPrice?: number; reorderThreshold?: number }
  ): Promise<InventoryItem> {
    const cleanSku = String(sku ?? '').trim().toUpperCase();
    if (!cleanSku) {
      throw new Error('SKU is required.');
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('Quantity to add must be a positive integer.');
    }

    const addQty = Math.floor(quantity);
    const now = new Date().toISOString();
    const db = getDb();

    const existing = db.prepare('SELECT * FROM inventory_items WHERE sku = ?').get(cleanSku) as RawInventoryRow | undefined;

    if (existing) {
      const nextQuantity = existing.quantity + addQty;
      db.prepare('UPDATE inventory_items SET quantity = ?, updated_at = ? WHERE sku = ?').run(
        nextQuantity,
        now,
        cleanSku
      );
      const updated = db.prepare('SELECT * FROM inventory_items WHERE sku = ?').get(cleanSku) as RawInventoryRow;
      return mapRow(updated);
    }

    const name = String(metadata?.name ?? `Catalog Item ${cleanSku}`).trim();
    const category = String(metadata?.category ?? 'General Hardware').trim();
    const unitPrice = Number.isFinite(metadata?.unitPrice) && (metadata?.unitPrice ?? 0) >= 0 ? Number(metadata?.unitPrice) : 100;
    const reorderThreshold =
      Number.isFinite(metadata?.reorderThreshold) && (metadata?.reorderThreshold ?? 0) >= 0
        ? Math.floor(Number(metadata?.reorderThreshold))
        : 10;

    db.prepare(
      `INSERT INTO inventory_items (sku, name, category, quantity, reorder_threshold, unit_price, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(cleanSku, name, category, addQty, reorderThreshold, unitPrice, now);

    const inserted = db.prepare('SELECT * FROM inventory_items WHERE sku = ?').get(cleanSku) as RawInventoryRow;
    return mapRow(inserted);
  }

  public static async removeStock(sku: string, quantity: number): Promise<InventoryItem> {
    const cleanSku = String(sku ?? '').trim().toUpperCase();
    if (!cleanSku) {
      throw new Error('SKU is required.');
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('Quantity to remove must be a positive integer.');
    }

    const deductQty = Math.floor(quantity);
    const db = getDb();

    const existing = db.prepare('SELECT * FROM inventory_items WHERE sku = ?').get(cleanSku) as RawInventoryRow | undefined;
    if (!existing) {
      throw new Error(`SKU "${cleanSku}" was not found in inventory.`);
    }
    if (existing.quantity < deductQty) {
      throw new Error(
        `Insufficient stock for ${cleanSku}: requested ${deductQty}, available ${existing.quantity}.`
      );
    }

    const now = new Date().toISOString();
    const nextQuantity = existing.quantity - deductQty;
    db.prepare('UPDATE inventory_items SET quantity = ?, updated_at = ? WHERE sku = ?').run(
      nextQuantity,
      now,
      cleanSku
    );

    const updated = db.prepare('SELECT * FROM inventory_items WHERE sku = ?').get(cleanSku) as RawInventoryRow;
    return mapRow(updated);
  }

  public static async checkAvailability(
    sku: string,
    requiredQuantity: number = 1
  ): Promise<AvailabilityResult> {
    const cleanSku = String(sku ?? '').trim().toUpperCase();
    if (!cleanSku) {
      throw new Error('SKU is required.');
    }
    const reqQty = Math.max(1, Math.floor(Number(requiredQuantity) || 1));

    const db = getDb();
    const existing = db.prepare('SELECT * FROM inventory_items WHERE sku = ?').get(cleanSku) as RawInventoryRow | undefined;

    if (!existing) {
      return {
        sku: cleanSku,
        name: 'Unknown SKU',
        available: false,
        currentStock: 0,
        requiredQuantity: reqQty,
        shortfall: reqQty,
        belowReorderThreshold: true,
      };
    }

    const available = existing.quantity >= reqQty;
    return {
      sku: existing.sku,
      name: existing.name,
      available,
      currentStock: existing.quantity,
      requiredQuantity: reqQty,
      shortfall: available ? 0 : reqQty - existing.quantity,
      belowReorderThreshold: existing.quantity <= existing.reorder_threshold,
    };
  }

  public static async getInventoryReport(): Promise<InventoryReport> {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM inventory_items ORDER BY sku ASC').all() as RawInventoryRow[];
    const items = rows.map(mapRow);

    const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalValuation =
      Math.round((items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0) + Number.EPSILON) * 100) /
      100;
    const lowStockItems = items.filter((item) => item.quantity <= item.reorderThreshold);

    return {
      totalSkus: items.length,
      totalUnits,
      totalValuation,
      lowStockItems,
      items,
      generatedAt: new Date().toISOString(),
    };
  }
}
