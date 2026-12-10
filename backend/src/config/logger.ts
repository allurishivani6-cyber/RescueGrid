export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    console.log(
      JSON.stringify({ level: 'info', ts: new Date().toISOString(), message, ...(meta || {}) })
    );
  },
  warn(message: string, meta?: Record<string, unknown>) {
    console.warn(
      JSON.stringify({ level: 'warn', ts: new Date().toISOString(), message, ...(meta || {}) })
    );
  },
  error(message: string, err?: unknown) {
    const safeError =
      err instanceof Error
        ? { name: err.name, message: err.message }
        : err && typeof err === 'object'
        ? err
        : { detail: String(err) };
    console.error(
      JSON.stringify({ level: 'error', ts: new Date().toISOString(), message, error: safeError })
    );
  },
};
