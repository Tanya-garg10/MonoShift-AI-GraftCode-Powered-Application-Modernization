import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

let dbInstance: Database.Database | null = null;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function initDatabase(customPath?: string): Database.Database {
  const targetPath = customPath ?? process.env.MONOSHIFT_DB_PATH ?? path.resolve(process.cwd(), 'data', 'monoshift.db');

  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(targetPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'architect',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL,
      tax_rate REAL NOT NULL,
      tax_amount REAL NOT NULL,
      total_amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'issued',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      sku TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      reorder_threshold INTEGER NOT NULL DEFAULT 10,
      unit_price REAL NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient TEXT NOT NULL,
      channel TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS execution_logs (
      id TEXT PRIMARY KEY,
      module_name TEXT NOT NULL,
      method_name TEXT NOT NULL,
      execution_mode TEXT NOT NULL,
      status TEXT NOT NULL,
      duration_ms REAL NOT NULL,
      input_json TEXT NOT NULL,
      output_json TEXT,
      error_message TEXT,
      gateway_host TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS modernization_state (
      module_name TEXT PRIMARY KEY,
      extracted INTEGER NOT NULL DEFAULT 0,
      execution_mode TEXT NOT NULL DEFAULT 'local',
      coupling_score REAL NOT NULL,
      extraction_priority INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_reports (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      analysis_json TEXT NOT NULL,
      model_used TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS runtime_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  dbInstance = db;
  seedDatabase(db);
  return db;
}

export function getDb(): Database.Database {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function seedDatabase(db: Database.Database): void {
  const now = new Date().toISOString();

  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get('demo@monoshift.dev') as { id: string } | undefined;
  if (!existingUser) {
    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      'usr-demo-architect',
      'Alex Rivera',
      'demo@monoshift.dev',
      hashPassword('MonoShift2026!'),
      'Lead Architect',
      now
    );
  }

  const modCount = (db.prepare('SELECT COUNT(*) as c FROM modernization_state').get() as { c: number }).c;
  if (modCount === 0) {
    const insertMod = db.prepare(
      'INSERT INTO modernization_state (module_name, extracted, execution_mode, coupling_score, extraction_priority, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insertMod.run('NotificationModule', 1, 'local', 0.24, 1, now);
    insertMod.run('BillingModule', 1, 'local', 0.58, 2, now);
    insertMod.run('InventoryModule', 0, 'local', 0.72, 3, now);
  }

  const invCount = (db.prepare('SELECT COUNT(*) as c FROM inventory_items').get() as { c: number }).c;
  if (invCount === 0) {
    const insertInv = db.prepare(
      'INSERT INTO inventory_items (sku, name, category, quantity, reorder_threshold, unit_price, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertInv.run('SKU-1001', 'Enterprise Compute Node', 'Compute Hardware', 48, 12, 1240.00, now);
    insertInv.run('SKU-1002', 'NVMe Storage Array 16TB', 'Storage', 22, 8, 890.00, now);
    insertInv.run('SKU-1003', 'Edge Gateway Appliance', 'Networking', 15, 10, 640.00, now);
    insertInv.run('SKU-1004', 'Telemetry Sensor Pack', 'IoT Modules', 6, 15, 195.00, now);
    insertInv.run('SKU-1005', 'Optical Transceiver 40G', 'Networking', 110, 25, 145.00, now);
    insertInv.run('SKU-1006', 'Rack Power Distribution Unit', 'Infrastructure', 31, 10, 320.00, now);
  }

  const invoiceCount = (db.prepare('SELECT COUNT(*) as c FROM invoices').get() as { c: number }).c;
  if (invoiceCount === 0) {
    const insertBill = db.prepare(
      'INSERT INTO invoices (id, customer_name, customer_email, items_json, subtotal, tax_rate, tax_amount, total_amount, currency, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000).toISOString();

    insertBill.run(
      'INV-2026-001',
      'Northstar Logistics Corp',
      'ap@northstarlogistics.io',
      JSON.stringify([{ sku: 'SKU-1001', description: 'Enterprise Compute Node', quantity: 4, unitPrice: 1240 }]),
      4960.00,
      0.0825,
      409.20,
      5369.20,
      'USD',
      'paid',
      daysAgo(12)
    );
    insertBill.run(
      'INV-2026-002',
      'Helios Semiconductor',
      'finance@helios-semi.com',
      JSON.stringify([{ sku: 'SKU-1002', description: 'NVMe Storage Array 16TB', quantity: 6, unitPrice: 890 }]),
      5340.00,
      0.08875,
      473.93,
      5813.93,
      'USD',
      'paid',
      daysAgo(9)
    );
    insertBill.run(
      'INV-2026-003',
      'Veridian Health Systems',
      'billing@veridianhealth.org',
      JSON.stringify([{ sku: 'SKU-1003', description: 'Edge Gateway Appliance', quantity: 5, unitPrice: 640 }]),
      3200.00,
      0.1,
      320.00,
      3520.00,
      'USD',
      'issued',
      daysAgo(5)
    );
    insertBill.run(
      'INV-2026-004',
      'Kestrel Robotics GmbH',
      'accounts@kestrel-robotics.de',
      JSON.stringify([{ sku: 'SKU-1005', description: 'Optical Transceiver 40G', quantity: 12, unitPrice: 145 }]),
      1740.00,
      0.19,
      330.60,
      2070.60,
      'USD',
      'paid',
      daysAgo(3)
    );
    insertBill.run(
      'INV-2026-005',
      'Meridian Cloud Services',
      'procurement@meridiancloud.net',
      JSON.stringify([{ sku: 'SKU-1006', description: 'Rack Power Distribution Unit', quantity: 8, unitPrice: 320 }]),
      2560.00,
      0.0825,
      211.20,
      2771.20,
      'USD',
      'issued',
      daysAgo(1)
    );
  }

  const notifCount = (db.prepare('SELECT COUNT(*) as c FROM notifications').get() as { c: number }).c;
  if (notifCount === 0) {
    const insertNotif = db.prepare(
      'INSERT INTO notifications (id, recipient, channel, subject, message, status, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

    insertNotif.run('NTF-1001', 'ap@northstarlogistics.io', 'email', 'Invoice INV-2026-001 Paid', 'Payment confirmed for $5,369.20 USD.', 'delivered', JSON.stringify({ invoiceId: 'INV-2026-001' }), hoursAgo(96));
    insertNotif.run('NTF-1002', '#ops-inventory', 'slack', 'Low Stock Alert: SKU-1004', 'Telemetry Sensor Pack fell below reorder threshold (6/15).', 'delivered', JSON.stringify({ sku: 'SKU-1004' }), hoursAgo(48));
    insertNotif.run('NTF-1003', 'billing@veridianhealth.org', 'email', 'Invoice INV-2026-003 Issued', 'Your invoice for $3,520.00 USD has been issued.', 'delivered', JSON.stringify({ invoiceId: 'INV-2026-003' }), hoursAgo(36));
    insertNotif.run('NTF-1004', 'https://hooks.corebiz.internal/erp', 'webhook', 'ERP Ledger Sync', 'Dispatched batch settlement event for INV-2026-004.', 'delivered', JSON.stringify({ invoiceId: 'INV-2026-004' }), hoursAgo(24));
    insertNotif.run('NTF-1005', 'procurement@meridiancloud.net', 'email', 'Invoice INV-2026-005 Issued', 'Invoice generated for 8x Rack Power Distribution Unit.', 'delivered', JSON.stringify({ invoiceId: 'INV-2026-005' }), hoursAgo(12));
  }

  const logCount = (db.prepare('SELECT COUNT(*) as c FROM execution_logs').get() as { c: number }).c;
  if (logCount === 0) {
    const insertLog = db.prepare(
      'INSERT INTO execution_logs (id, module_name, method_name, execution_mode, status, duration_ms, input_json, output_json, error_message, gateway_host, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

    const seedLogs: Array<[string, string, string, string, string, number, string, string, string | null, string | null, string]> = [
      ['EXE-001', 'BillingModule', 'getRevenueSummary', 'local', 'success', 1.42, '{}', '{"totalRevenue":19544.93}', null, null, minsAgo(180)],
      ['EXE-002', 'InventoryModule', 'checkAvailability', 'local', 'success', 0.89, '{"sku":"SKU-1001","requiredQuantity":4}', '{"available":true,"currentStock":48}', null, null, minsAgo(160)],
      ['EXE-003', 'NotificationModule', 'getNotificationHistory', 'local', 'success', 1.15, '{"limit":5}', '{"count":5}', null, null, minsAgo(140)],
      ['EXE-004', 'BillingModule', 'calculateTax', 'local', 'success', 0.44, '{"subtotal":2500,"regionCode":"US-CA"}', '{"taxRate":0.0825,"taxAmount":206.25}', null, null, minsAgo(120)],
      ['EXE-005', 'InventoryModule', 'getInventoryReport', 'local', 'success', 1.91, '{}', '{"totalSkus":6,"lowStockCount":1}', null, null, minsAgo(95)],
      ['EXE-006', 'NotificationModule', 'sendNotification', 'local', 'success', 1.63, '{"recipient":"#ops-alerts","channel":"slack","subject":"Baseline Check"}', '{"status":"delivered"}', null, null, minsAgo(75)],
      ['EXE-007', 'BillingModule', 'getInvoice', 'local', 'success', 0.78, '{"invoiceId":"INV-2026-001"}', '{"id":"INV-2026-001","totalAmount":5369.2}', null, null, minsAgo(55)],
      ['EXE-008', 'InventoryModule', 'addStock', 'local', 'success', 1.27, '{"sku":"SKU-1005","quantity":10}', '{"sku":"SKU-1005","quantity":110}', null, null, minsAgo(35)],
    ];

    for (const row of seedLogs) {
      insertLog.run(...row);
    }
  }
}
