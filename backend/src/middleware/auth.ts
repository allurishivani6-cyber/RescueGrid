import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { AuthUser, UserRole } from '../types/domain.js';
import { UnauthorizedError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const DEMO_SIGNING_SECRET =
  process.env.DEMO_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

export function signDemoToken(user: AuthUser): string {
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', DEMO_SIGNING_SECRET).update(payload).digest('base64url');
  return `demo.${payload}.${sig}`;
}

export function verifyDemoToken(token: string): AuthUser | null {
  if (!token.startsWith('demo.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', DEMO_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return {
      id: parsed.id,
      email: parsed.email,
      full_name: parsed.full_name,
      role: parsed.role as UserRole,
      supplier_id: parsed.supplier_id ?? null,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Missing or invalid Authorization Bearer token'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new UnauthorizedError('Empty Bearer token'));
  }

  // Live Supabase JWT verification
  if (env.supabaseConfigured && supabaseAdmin) {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      return next(new UnauthorizedError('Invalid or expired Supabase session token'));
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, role, supplier_id')
      .eq('id', data.user.id)
      .maybeSingle();

    req.user = {
      id: data.user.id,
      email: profile?.email || data.user.email || 'unknown@rescuegrid.org',
      full_name:
        profile?.full_name ||
        (data.user.user_metadata?.full_name as string) ||
        'RescueGrid Operator',
      role: (profile?.role as UserRole) || 'relief_volunteer',
      supplier_id: profile?.supplier_id ?? null,
    };
    return next();
  }

  // Demo / Test mode signed token verification (never active when Supabase is configured)
  const demoUser = verifyDemoToken(token);
  if (!demoUser) {
    return next(new UnauthorizedError('Invalid or expired session token'));
  }

  req.user = demoUser;
  return next();
}
