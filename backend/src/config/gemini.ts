import { GoogleGenAI } from '@google/genai';
import { z, ZodSchema } from 'zod';
import { env } from './env.js';
import { logger } from './logger.js';

let client: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!env.geminiConfigured) return null;
  if (!client) {
    client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return client;
}

export async function generateStructuredAgentJson<T>(options: {
  agentName: string;
  systemInstruction: string;
  prompt: string;
  schema: ZodSchema<T>;
  fallback: () => T;
  timeoutMs?: number;
}): Promise<{ data: T; provider: 'gemini' | 'deterministic_fallback'; warning?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      data: options.fallback(),
      provider: 'deterministic_fallback',
      warning: 'GEMINI_API_KEY not configured; used deterministic analytical fallback.',
    };
  }

  const timeoutMs = options.timeoutMs ?? 9000;
  const schemaTemplate = options.fallback();
  try {
    const callPromise = ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: `Return ONLY a valid JSON object using the exact keys and value types shown in this schema template (never rename keys; keep verified numeric facts accurate):\n${JSON.stringify(
        schemaTemplate
      )}\n\nOperational Input:\n${options.prompt}`,
      config: {
        systemInstruction: options.systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${options.agentName} Gemini timeout (${timeoutMs}ms)`)), timeoutMs)
    );

    const response = await Promise.race([callPromise, timeoutPromise]);
    const rawText = response.text?.trim();
    if (!rawText) {
      throw new Error('Empty response from Gemini');
    }

    const parsedJson = JSON.parse(rawText);
    const validated = options.schema.safeParse(parsedJson);
    if (!validated.success) {
      logger.warn(`Gemini output failed Zod validation for ${options.agentName}`, {
        errors: validated.error.flatten().fieldErrors,
      });
      return {
        data: options.fallback(),
        provider: 'deterministic_fallback',
        warning: 'Gemini output did not match strict schema; deterministic fallback used.',
      };
    }

    return {
      data: validated.data,
      provider: 'gemini',
    };
  } catch (err) {
    logger.warn(`Gemini call failed for ${options.agentName}; using fallback`, {
      reason: err instanceof Error ? err.message : String(err),
    });
    return {
      data: options.fallback(),
      provider: 'deterministic_fallback',
      warning: err instanceof Error ? err.message : 'Gemini unavailable',
    };
  }
}
