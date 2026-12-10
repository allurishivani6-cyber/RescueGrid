import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  GOOGLE_MAPS_API_KEY: z.string().optional().default(''),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

const isRealValue = (val: string, placeholders: string[]) =>
  Boolean(val) && !placeholders.some((p) => val.includes(p));

export const env = {
  ...raw,
  supabaseConfigured:
    isRealValue(raw.SUPABASE_URL, ['your-project-ref']) &&
    isRealValue(raw.SUPABASE_ANON_KEY, ['your_supabase']) &&
    isRealValue(raw.SUPABASE_SERVICE_ROLE_KEY, ['your_supabase']),
  geminiConfigured: isRealValue(raw.GEMINI_API_KEY, ['your_gemini_api_key']),
  googleMapsConfigured: Boolean(raw.GOOGLE_MAPS_API_KEY && raw.GOOGLE_MAPS_API_KEY.trim().length > 5),
};
