// Footicket API yordamchisi: token saqlash, so'rov yuborish, step-up auth.

const TOKEN_KEY = 'footicket_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// ─── Step-up auth (xavfli admin amallari uchun parol qayta-tasdiqi) ───
let stepUpToken: string | null = null;
let stepUpExpiresAt = 0;

export function clearStepUpToken() {
  stepUpToken = null;
  stepUpExpiresAt = 0;
}

export async function fetchStepUpToken(password: string): Promise<string> {
  const res = await fetch('/api/auth/stepup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getStoredToken() || ''}`,
    },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Tasdiqlash amalga oshmadi');
  }
  return data.token as string;
}

export async function ensureStepUpToken(): Promise<string> {
  if (stepUpToken && Date.now() < stepUpExpiresAt) return stepUpToken;
  // Oddiy (modal bo'lmagan) foydalanish uchun parolni prompt orqali so'raymiz.
  // Real loyihada bu modal orqali bajariladi.
  const password = window.prompt('Parolni tasdiqlang:');
  if (!password) throw new Error('Tasdiqlash bekor qilindi');
  const token = await fetchStepUpToken(password);
  stepUpToken = token;
  stepUpExpiresAt = Date.now() + 9 * 60 * 1000;
  return stepUpToken;
}

export class ApiError extends Error {
  status: number;
  attemptsLeft?: number;
  maxAttempts?: number;
  retryAfterSec?: number;
  rateLimited?: boolean;

  constructor(message: string, status: number, data: Record<string, any> = {}, headers?: Headers) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    if (typeof data.attempts_left === 'number') this.attemptsLeft = data.attempts_left;
    if (typeof data.max_attempts === 'number') this.maxAttempts = data.max_attempts;
    if (typeof data.retryAfterSec === 'number') this.retryAfterSec = data.retryAfterSec;
    this.rateLimited = data.rate_limited === true || status === 429;
    if (this.retryAfterSec === undefined) {
      const ra = Number(headers?.get('Retry-After') || 0);
      if (ra > 0) this.retryAfterSec = ra;
    }
  }
}

function apiErrorMessage(data: Record<string, any>, fallback: string): string {
  const base = typeof data.error === 'string' && data.error ? data.error : fallback;
  const parts: string[] = [];
  if (typeof data.attempts_left === 'number' && !base.includes('urinish qoldi')) {
    parts.push(data.attempts_left > 0 ? `yana ${data.attempts_left} urinish qoldi` : 'urinishlar tugadi');
  }
  if (typeof data.retryAfterSec === 'number' && !base.includes('kuting')) {
    const s = data.retryAfterSec;
    parts.push(s >= 60 ? `~${Math.ceil(s / 60)} daqiqadan so'ng qayta urinib ko'ring` : `${s} soniyadan so'ng qayta urinib ko'ring`);
  }
  return parts.length ? `${base} (${parts.join(', ')})` : base;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit & { timeoutMs?: number; requiresStepUp?: boolean } = {}
): Promise<T> {
  const { timeoutMs, requiresStepUp, ...init } = options;
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string>),
  };

  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (requiresStepUp) headers['x-stepup'] = await ensureStepUpToken();

  let signal: AbortSignal | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (timeoutMs && timeoutMs > 0) {
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), timeoutMs);
    signal = controller.signal;
  }

  let response: Response;
  try {
    response = await fetch(endpoint, { cache: 'no-store', ...init, headers, signal });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error("Server javob bermadi. Ulanish vaqtinchalik uzildi — qaytadan urinib ko'ring.");
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && (data as any)?.stepup_required) {
      clearStepUpToken();
    }
    throw new ApiError(
      apiErrorMessage(data as Record<string, any>, `So'rov bajarilmadi: status ${response.status}`),
      response.status,
      data as Record<string, any>,
      response.headers
    );
  }

  return data as T;
}
