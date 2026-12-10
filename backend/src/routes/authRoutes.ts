import crypto from 'crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { requireAuth, signDemoToken } from '../middleware/auth.js';
import { requireRoles } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { DemoLoginSchema } from '../validators/schemas.js';
import { ForbiddenError } from '../utils/errors.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { db } from '../database/store.js';

export const authRouter = Router();

authRouter.get('/me', requireAuth, (req, res) => {
  sendSuccess(res, req.user);
});

authRouter.post('/demo-login', validateBody(DemoLoginSchema), async (req, res, next) => {
  if (env.supabaseConfigured) {
    return next(
      new ForbiddenError('Demo login is disabled when Supabase Authentication is configured.')
    );
  }

  const { role, full_name } = req.body;
  const user = {
    id: crypto.randomUUID(),
    email: `${role}@demo.rescuegrid.org`,
    full_name:
      full_name ||
      `Demo ${role
        .split('_')
        .map((w: string) => w[0].toUpperCase() + w.slice(1))
        .join(' ')}`,
    role,
    supplier_id: null,
  };

  const token = signDemoToken(user);
  await db.addAuditLog({
    actor_id: user.id,
    actor_email: user.email,
    actor_role: user.role,
    action: 'DEMO_SESSION_STARTED',
    entity_type: 'auth',
    details: { role },
    is_simulated: false,
  });

  return sendSuccess(res, { token, user });
});

authRouter.get(
  '/audit-logs',
  requireAuth,
  requireRoles('super_admin', 'emergency_coordinator'),
  async (_req, res, next) => {
    try {
      const logs = await db.listAuditLogs(100);
      sendSuccess(res, logs);
    } catch (err) {
      next(err);
    }
  }
);
