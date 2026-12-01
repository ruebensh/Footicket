// ─── Rate limiting ──────────────────────────────────────────────────────────
// Dizayn:
//  * Bucket KEY hech qachon client-controlled xom qiymatlardan tuzilmaydi:
//    - `Authorization` header hash'i ISHLATILMAYDI;
//    - `req.path` (dynamic ID'lar, query) ISHLATILMAYDI — o'rniga limiter mount
//      qilingan STATIK scope (`/api/auth`, `/api/booking`, ...) ishlatiladi.
//    Bucket soni: scope × identity — chegaralangan.
//  * Identity: EXPOSED muhitda JWT signature'i tekshirilgan `userId` (imzolangan
//    — qalbakilashtirib bo'lmaydi); token yo'q/yaroqsiz bo'lsa `req.ip`.
//  * Bounded store: maksimal kalit soni + muddati o'tgan kalitlarni tozalash.
//  * Fail-CLOSED: store xatosida so'rov 429 bilan bloklanadi.

import type { Request, Response, NextFunction } from 'express';

export interface BucketStore {
  /** Kalitni 1 ga oshiradi; yangi kalitda window boshlanadi. */
  incr(key: string, windowMs: number, maxKeys: number): Promise<{ count: number; reset: number } | null>;
}

/**
 * Process-local bounded store. `maxKeys` chegarasi to'ldi bo'lsa, muddati
 * eng yaqin tugaydigan kalitlar siqib chiqariladi — Map HECH QACHON cheksiz
 * o'smaydi.
 */
export function memoryStore(): BucketStore & { size(): number } {
  const hits = new Map<string, { count: number; reset: number }>();
  return {
    incr(key, windowMs, maxKeys) {
      const now = Date.now();
      let rec = hits.get(key);
      if (!rec || now > rec.reset) {
        if (hits.size >= maxKeys) {
          let evicted = false;
          for (const [k, v] of hits) {
            if (now > v.reset) {
              hits.delete(k);
              evicted = true;
              if (hits.size < maxKeys) break;
            }
          }
          if (!evicted && hits.size >= maxKeys) {
            let oldestKey: string | undefined;
            let oldestReset = Infinity;
            for (const [k, v] of hits) {
              if (v.reset < oldestReset) {
                oldestReset = v.reset;
                oldestKey = k;
              }
            }
            if (oldestKey !== undefined) hits.delete(oldestKey);
          }
        }
        rec = { count: 0, reset: now + windowMs };
        hits.set(key, rec);
      }
      rec.count++;
      return Promise.resolve(rec);
    },
    size() {
      return hits.size;
    },
  };
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
  /** Limiter'ga statik bag'langan scope (masalan '/api/auth'). */
  scope: string;
  /** (req) → bucket identity. NATIJAGA `scope` qo'shiladi. */
  identity(req: Request): string;
  store?: BucketStore;
  /** Store xatosida xatti-harakat. DEFAULT = fail-CLOSED (429). */
  failOpen?: boolean;
}

export function buildRateLimit(opts: RateLimitOptions) {
  const store = opts.store || memoryStore();
  const MAX_KEYS = 100_000;
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = `${opts.scope}|${opts.identity(req)}`;
      const rec = await store.incr(key, opts.windowMs, MAX_KEYS);
      if (!rec) return next();
      const resetSec = Math.max(0, Math.ceil((rec.reset - Date.now()) / 1000));
      res.setHeader('X-RateLimit-Limit', String(opts.max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, opts.max - rec.count)));
      res.setHeader('X-RateLimit-Reset', String(resetSec));
      if (rec.count > opts.max) {
        const retryAfterSec = Math.max(1, resetSec);
        res.setHeader('Retry-After', String(retryAfterSec));
        return res.status(429).json({
          error: opts.message,
          rate_limited: true,
          retryAfterSec,
          limit: opts.max,
          windowMs: opts.windowMs,
        });
      }
      next();
    } catch (err) {
      console.error('[rateLimit] store error:', err);
      if (opts.failOpen) return next();
      const retryAfterSec = Math.max(1, Math.ceil(opts.windowMs / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: opts.message,
        rate_limited: true,
        retryAfterSec,
        limit: opts.max,
        windowMs: opts.windowMs,
      });
    }
  };
}

/**
 * `trust proxy` deployment topologiyasiga mos kelishi SHART.
 *   - default `1` — bitta ishonchli reverse proxy;
 *   - `0`/`false`/`direct` — proxy sarlavhalariga umuman ishonilmaydi;
 *   - boshqa qiymat — Express validatsiyasiga uzatiladi.
 */
export function resolveTrustProxy(raw: string | undefined): boolean | number | string {
  const value = (raw ?? '1').trim();
  if (value === '0' || value === 'false' || value.toLowerCase() === 'direct') return false;
  if (/^\d+$/.test(value)) return Number(value);
  return value;
}
