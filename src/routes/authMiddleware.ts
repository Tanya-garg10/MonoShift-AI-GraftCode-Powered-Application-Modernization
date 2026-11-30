import type { NextFunction, Request, Response } from 'express';
import { getDb } from '../database/db.ts';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  sessionToken?: string;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const parts = header.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') return null;
  const token = parts[1].trim();
  return token.length > 0 ? token : null;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to access the workspace.' });
    return;
  }

  try {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.role, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token) as (AuthenticatedUser & { expires_at: string }) | undefined;

    if (!row) {
      res.status(401).json({ error: 'Session is invalid or expired. Please sign in again.' });
      return;
    }

    if (new Date(row.expires_at).getTime() <= Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }

    req.user = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
    };
    req.sessionToken = token;
    next();
  } catch {
    res.status(500).json({ error: 'Failed to verify authentication session.' });
  }
}
