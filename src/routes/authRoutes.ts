import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb, hashPassword, verifyPassword } from '../database/db.ts';
import { extractBearerToken, requireAuth, type AuthenticatedRequest } from './authMiddleware.ts';

export const authRouter = Router();

function createSessionForUser(userId: string): { token: string; expiresAt: string } {
  const db = getDb();
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  db.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    token,
    userId,
    expiresAt,
    now
  );

  return { token, expiresAt };
}

authRouter.post('/register', (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const role = String(req.body?.role ?? 'Software Architect').trim() || 'Software Architect';

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = `usr-${crypto.randomBytes(6).toString('hex')}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(
      'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(userId, name, email, passwordHash, role.slice(0, 40), now);

    const session = createSessionForUser(userId);
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: { id: userId, name, email, role: role.slice(0, 40) },
    });
  } catch {
    res.status(500).json({ error: 'Unable to register account.' });
  }
});

authRouter.post('/login', (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const user = db
      .prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?')
      .get(email) as
      | { id: string; name: string; email: string; password_hash: string; role: string }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const session = createSessionForUser(user.id);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch {
    res.status(500).json({ error: 'Login failed due to a server error.' });
  }
});

authRouter.post('/demo', (_req, res) => {
  try {
    const db = getDb();
    const demoUser = db
      .prepare('SELECT id, name, email, role FROM users WHERE email = ?')
      .get('demo@monoshift.dev') as
      | { id: string; name: string; email: string; role: string }
      | undefined;

    if (!demoUser) {
      res.status(404).json({ error: 'Demo workspace user is not initialized.' });
      return;
    }

    const session = createSessionForUser(demoUser.id);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: demoUser,
    });
  } catch {
    res.status(500).json({ error: 'Unable to launch demo workspace session.' });
  }
});

authRouter.post('/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    try {
      getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
    } catch {
      // ignore
    }
  }
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});
