import crypto from 'node:crypto';
import { getDb } from '../../database/db.ts';
import type { NotificationRecord, SendNotificationInput } from '../types.ts';

interface RawNotificationRow {
  id: string;
  recipient: string;
  channel: string;
  subject: string;
  message: string;
  status: string;
  metadata_json: string;
  created_at: string;
}

const VALID_CHANNELS = new Set(['email', 'slack', 'webhook', 'sms']);

/**
 * NotificationModule — CoreBiz Customer & Ops Dispatch Domain
 * Exposes public static methods compatible with GraftCode Gateway discovery.
 */
export class NotificationModule {
  public static async sendNotification(input: SendNotificationInput): Promise<NotificationRecord> {
    if (!input || typeof input !== 'object') {
      throw new Error('Notification input payload is required.');
    }

    const recipient = String(input.recipient ?? '').trim();
    const channel = String(input.channel ?? 'email').trim().toLowerCase();
    const subject = String(input.subject ?? '').trim();
    const message = String(input.message ?? '').trim();

    if (!recipient) {
      throw new Error('Recipient is required.');
    }
    if (!VALID_CHANNELS.has(channel)) {
      throw new Error(`Unsupported notification channel "${channel}". Supported: email, slack, webhook, sms.`);
    }
    if (!subject) {
      throw new Error('Notification subject is required.');
    }
    if (!message) {
      throw new Error('Notification message body is required.');
    }

    const id = `NTF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();
    const metadata = input.metadata && typeof input.metadata === 'object' ? input.metadata : {};

    const db = getDb();
    db.prepare(
      `INSERT INTO notifications (id, recipient, channel, subject, message, status, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, recipient, channel, subject, message, 'delivered', JSON.stringify(metadata), createdAt);

    return {
      id,
      recipient,
      channel,
      subject,
      message,
      status: 'delivered',
      metadata,
      createdAt,
    };
  }

  public static async getNotificationHistory(
    limit: number = 25,
    channel?: string
  ): Promise<NotificationRecord[]> {
    const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 25)));
    const db = getDb();

    let rows: RawNotificationRow[];
    if (channel && channel.trim()) {
      const normalizedChannel = channel.trim().toLowerCase();
      rows = db
        .prepare('SELECT * FROM notifications WHERE channel = ? ORDER BY created_at DESC LIMIT ?')
        .all(normalizedChannel, safeLimit) as RawNotificationRow[];
    } else {
      rows = db
        .prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT ?')
        .all(safeLimit) as RawNotificationRow[];
    }

    return rows.map((row) => ({
      id: row.id,
      recipient: row.recipient,
      channel: row.channel,
      subject: row.subject,
      message: row.message,
      status: row.status,
      metadata: JSON.parse(row.metadata_json || '{}') as Record<string, unknown>,
      createdAt: row.created_at,
    }));
  }
}
