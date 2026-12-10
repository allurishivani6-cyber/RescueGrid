import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

const app = createApp();

app.listen(env.PORT, () => {
  logger.info(`RescueGrid AI Backend listening on port ${env.PORT}`, {
    env: env.NODE_ENV,
    supabaseConfigured: env.supabaseConfigured,
    geminiConfigured: env.geminiConfigured,
    googleMapsConfigured: env.googleMapsConfigured,
  });
});
