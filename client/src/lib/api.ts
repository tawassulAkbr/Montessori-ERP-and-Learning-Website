import { demoRole, demoRequest, demoNotice } from './demo';
import { enqueue } from './offlineQueue';

const TOKEN_KEY = 'kg_token';

export const getToken = (): string | null => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (token: string): void => sessionStorage.setItem(TOKEN_KEY, token);
export const clearToken = (): void => sessionStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export class QueuedError extends Error {
  opId: string;

  constructor(opId: string) {
    super('Saved offline — it will sync when the connection returns.');
    this.name = 'QueuedError';
    this.opId = opId;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const role = demoRole();
  if (role && !(method === 'POST' && path === '/auth/login')) return demoRequest(role, method, path, body) as T;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (method !== 'GET' && token && token === getToken() && !path.startsWith('/auth/')) {
      const queued = enqueue({ method, path, body });
      throw new QueuedError(queued.opId);
    }
    throw err;
  }

  if (res.status === 401 && token && token === getToken() && !path.startsWith('/auth/')) {
    clearToken();
    window.dispatchEvent(new Event('kg-session-expired'));
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON response body
  }

  if (!res.ok) {
    const message = (data as { error?: string })?.error || `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }

  return data as T;
}

export const apiGet = <T>(path: string) => request<T>('GET', path);
export const apiPost = <T>(path: string, body?: unknown) => request<T>('POST', path, body);
export const apiPut = <T>(path: string, body?: unknown) => request<T>('PUT', path, body);
export const apiPatch = <T>(path: string, body?: unknown) => request<T>('PATCH', path, body);
export const apiDelete = <T>(path: string) => request<T>('DELETE', path);

export async function uploadFile(file: File): Promise<{ fileName: string; filePath: string; url: string }> {
  if (demoRole()) throw new Error(demoNotice);
  const form = new FormData();
  form.append('file', file);
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch('/api/upload', { method: 'POST', headers, body: form });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // ignore non-JSON
  }
  if (!res.ok) {
    const message = (data as { error?: string })?.error || `Upload failed (${res.status})`;
    throw new ApiError(res.status, message);
  }
  return data as { fileName: string; filePath: string; url: string };
}
