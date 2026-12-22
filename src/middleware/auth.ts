import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyJwt } from '../lib/auth-crypto.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface AppUser {
  id: number;
  uid: string | null;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'customer' | 'admin';
  isActive: boolean;
}

export interface AuthRequest extends Request {
  appUser?: AppUser;
  authSource?: 'firebase' | 'jwt';
}

const DEFAULT_ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || '').trim().toLowerCase();

async function upsertFirebaseUser(uid: string, email: string, name?: string): Promise<AppUser> {
  const normalizedEmail = email.trim().toLowerCase();
  const isEnvAdmin = DEFAULT_ADMIN_EMAIL !== '' && normalizedEmail === DEFAULT_ADMIN_EMAIL;

  // Check if user already exists by uid or email
  const existingByUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existingByUid.length > 0) {
    const existing = existingByUid[0];
    const shouldPromote = isEnvAdmin && existing.role !== 'admin';
    if (shouldPromote) {
      const [updated] = await db
        .update(users)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(users.id, existing.id))
        .returning();
      return {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        role: updated.role as 'customer' | 'admin',
        isActive: updated.isActive,
      };
    }
    return {
      id: existing.id,
      uid: existing.uid,
      email: existing.email,
      fullName: existing.fullName,
      phone: existing.phone,
      role: existing.role as 'customer' | 'admin',
      isActive: existing.isActive,
    };
  }

  const existingByEmail = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  if (existingByEmail.length > 0) {
    const existing = existingByEmail[0];
    const [linked] = await db
      .update(users)
      .set({
        uid,
        role: isEnvAdmin ? 'admin' : existing.role,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id))
      .returning();
    return {
      id: linked.id,
      uid: linked.uid,
      email: linked.email,
      fullName: linked.fullName,
      phone: linked.phone,
      role: linked.role as 'customer' | 'admin',
      isActive: linked.isActive,
    };
  }

  // Atomic insert with conflict safety
  const role: 'customer' | 'admin' = isEnvAdmin ? 'admin' : 'customer';
  const [inserted] = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      fullName: name?.trim() || normalizedEmail.split('@')[0],
      role,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: { uid, updatedAt: new Date() },
    })
    .returning();

  return {
    id: inserted.id,
    uid: inserted.uid,
    email: inserted.email,
    fullName: inserted.fullName,
    phone: inserted.phone,
    role: inserted.role as 'customer' | 'admin',
    isActive: inserted.isActive,
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  // Try app-issued JWT first (fast, offline HMAC verify)
  const jwtPayload = verifyJwt(token);
  if (jwtPayload) {
    try {
      const [user] = await db.select().from(users).where(eq(users.id, jwtPayload.sub)).limit(1);
      if (!user || !user.isActive) {
        res.status(401).json({ error: 'Account is inactive or no longer exists.' });
        return;
      }
      req.appUser = {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role as 'customer' | 'admin',
        isActive: user.isActive,
      };
      req.authSource = 'jwt';
      next();
      return;
    } catch (error) {
      console.error('Database error during JWT auth:', error);
      res.status(500).json({ error: 'Unable to verify account status.' });
      return;
    }
  }

  // Otherwise verify as Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email) {
      res.status(401).json({ error: 'Firebase account must include an email address.' });
      return;
    }
    const appUser = await upsertFirebaseUser(decoded.uid, decoded.email, decoded.name);
    if (!appUser.isActive) {
      res.status(403).json({ error: 'Your account has been disabled.' });
      return;
    }
    req.appUser = appUser;
    req.authSource = 'firebase';
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
  }
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (!req.appUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.appUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required for this action.' });
    return;
  }
  next();
};
