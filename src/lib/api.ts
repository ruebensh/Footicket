// ─── Footicket API mijozi ───────────────────────────────────────────────────
// Barcha tarmoq so'rovlari shu yerdan o'tadi: token boshqaruvi, xatolar va
// step-up (parolni qayta tasdiqlash) holati bir joyda hal qilinadi.

const TOKEN_KEY = 'footicket.token';
const STEPUP_KEY = 'footicket.stepup';

export interface ApiErrorPayload {
  error?: string;
  stepup_required?: boolean;
  retryAfterSec?: number;
  [key: string]: unknown;
}

export class ApiError extends Error {
  status: number;
  data: ApiErrorPayload;

  constructor(message: string, status: number, data: ApiErrorPayload = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }

  /** Server xavfli amal uchun parolni qayta so'rayaptimi? */
  get stepUpRequired(): boolean {
    return this.data?.stepup_required === true;
  }

  get retryAfterSec(): number | undefined {
    const v = this.data?.retryAfterSec;
    return typeof v === 'number' ? v : undefined;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* localStorage mavjud bo'lmasa — jim o'tamiz */
  }
}

export function getStepUpToken(): string | null {
  try {
    return localStorage.getItem(STEPUP_KEY);
  } catch {
    return null;
  }
}

export function setStepUpToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(STEPUP_KEY, token);
    else localStorage.removeItem(STEPUP_KEY);
  } catch {
    /* jim */
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Bearer token qo'shilsinmi. */
  auth?: boolean;
  /** `x-stepup` header'i qo'shilsinmi (auth ham kerak). */
  stepUp?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = false, stepUp = false, signal } = opts;

  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  if (auth || stepUp) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  if (stepUp) {
    const s = getStepUpToken();
    if (s) headers['x-stepup'] = s;
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ApiError("Tarmoqqa ulanib bo'lmadi. Internetni tekshiring.", 0, {});
  }

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = (isJson ? await res.json().catch(() => ({})) : {}) as ApiErrorPayload;

  if (!res.ok) {
    if (res.status === 401 && data?.stepup_required) {
      // Muddati o'tgan step-up tokenini tozalaymiz.
      setStepUpToken(null);
    }
    throw new ApiError(data?.error || `Xatolik (${res.status})`, res.status, data);
  }

  return data as T;
}
