import { Router } from 'express';
import { env } from '../config/env.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  sendSuccess(res, {
    status: 'ok',
    service: 'rescuegrid-ai-backend',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/config', (_req, res) => {
  sendSuccess(res, {
    supabaseConfigured: env.supabaseConfigured,
    geminiConfigured: env.geminiConfigured,
    googleMapsConfigured: env.googleMapsConfigured,
    openMeteoEnabled: true,
    mode: env.supabaseConfigured ? 'live' : 'demo_fallback',
  });
});
