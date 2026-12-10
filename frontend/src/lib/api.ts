import { supabase } from './supabase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string) || '/api';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) {
      headers['Authorization'] = `Bearer ${data.session.access_token}`;
      return headers;
    }
  }

  const demoSessionRaw = localStorage.getItem('rescuegrid_demo_session');
  if (demoSessionRaw) {
    try {
      const parsed = JSON.parse(demoSessionRaw);
      if (parsed?.token) {
        headers['Authorization'] = `Bearer ${parsed.token}`;
      }
    } catch {
      // ignore invalid local session
    }
  }

  return headers;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { includeSimulation?: boolean } = {}
): Promise<T> {
  const headers = await getAuthHeaders();
  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const message = payload?.error?.message || payload?.message || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, payload?.error?.details);
  }

  return (payload?.data !== undefined ? payload.data : payload) as T;
}
