import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { queryOne, runQuery } from '../db/database.ts';
import { INSECURE_ALLOWED } from '../lib/envSecurity.ts';

// SECURITY: haqiqiy deployda tanish (ma'lum) sirga qaytmaymiz. Faqat aniq
// lokal opt-in (LOCAL_DEV=1) bo'lsa fallback'ga ruxsat. Aks holda fail-closed.
const nodeEnv = process.env.NODE_ENV;
const ALLOW_INSECURE_DEV = INSECURE_ALLOWED;
if (!process.env.JWT_SECRET) {
  if (!ALLOW_INSECURE_DEV) {
    throw new Error(
      `FATAL: JWT_SECRET muhit o'zgaruvchisi qo'yilmagan — bu muhitda (${nodeEnv || 'unset'}) ishga tushirish taqiqlanadi (fail-closed).`
    );
  }
  // eslint-disable-next-line no-console
  console.warn(
    "⚠️  JWT_SECRET topilmadi — LOCAL DEV fallback ishlatilmoqda. HECH QACHON deploy muhitida shunday qoldirmang."
  );
}
const JWT_SECRET = process.env.JWT_SECRET || 'footicket-dev-insecure-secret-do-not-use-in-prod';
// Algoritmni QAT'IY qotiramiz — alg-confusion (none / RS→HS) xavfini yopamiz.
const JWT_ALG = 'HS256';
const JWT_VERIFY_OPTS: jwt.VerifyOptions = { algorithms: [JWT_ALG as jwt.Algorithm] };

/**
 * Footicket rollari — FAQAT futbol platformasiga xos (PROJECT_PLAN.md 3-bo'lim).
 */
export type Role = 'SUPER_ADMIN' | 'CLUB_ADMIN' | 'CASHIER' | 'CONTROLLER' | 'FAN';

export interface AuthUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  club_id: string | null;
  stadium_id: string | null;
  is_active: number;
  /** Sessiya bekor qilish kaliti: bu vaqtdan oldin berilgan JWT'lar yaroqsiz. */
  tokens_valid_after?: string | null;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

/** Rol ierarxiyasi — 10'lik bo'shliq bilan (kelajakda yangi daraja oson qo'shiladi). */
export const ROLE_LEVEL: Record<Role, number> = {
  FAN: 0,
  CONTROLLER: 20,
  CASHIER: 30,
  CLUB_ADMIN: 50,
  SUPER_ADMIN: 60,
};

/** Xodim (FAN bo'lmagan har qanday rol). */
export function isStaffRole(role?: string | null): boolean {
  return !!role && role !== 'FAN' && (ROLE_LEVEL[role as Role] ?? -1) >= ROLE_LEVEL.CONTROLLER;
}

export function hasMinLevel(role: string | null | undefined, min: Role): boolean {
  if (!role) return false;
  return (ROLE_LEVEL[role as Role] ?? -1) >= ROLE_LEVEL[min];
}

export function generateToken(user: { id: string; role: string }): string {
  // Imtiyozli (xodim) sessiyalar qisqa umrli — token o'g'irlansa, hujum oynasi
  // 30 kun emas, 3 kun.
  const privileged = (ROLE_LEVEL[user.role as Role] ?? 0) >= ROLE_LEVEL.CONTROLLER;
  return jwt.sign(
    { id: user.id, role: user.role },
    JWT_SECRET,
    { algorithm: JWT_ALG, expiresIn: privileged ? '3d' : '30d' }
  );
}

/**
 * Step-up token: xavfli xodim amallari oldidan parolni QAYTA tekshirib olinadigan
 * 10 daqiqalik qisqa muddatli token. Asosiy sessiyadan alohida.
 */
export function generateStepUpToken(user: { id: string; role: string }): string {
  return jwt.sign(
    { id: user.id, role: user.role, purpose: 'stepup' },
    JWT_SECRET,
    { algorithm: JWT_ALG, expiresIn: '10m' }
  );
}

/** requireAuth'dan KEYIN: xavfli yo'llarda maxsus `x-stepup` tokenini talab qiladi. */
export function requireStepUp(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers['x-stepup'];
  const token = typeof header === 'string' ? header : '';
  try {
    const decoded = jwt.verify(token, JWT_SECRET, JWT_VERIFY_OPTS) as any;
    if (decoded?.purpose === 'stepup' && decoded.id === req.user?.id) {
      return next();
    }
  } catch {
    /* pastga tushadi — 401 */
  }
  return res.status(401).json({
    error: 'Bu xavfli amal uchun parolni qayta tasdiqlash talab qilinadi',
    stepup_required: true,
  });
}

export async function authenticateToken(token: string): Promise<AuthUser | null> {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, JWT_VERIFY_OPTS) as any;
    if (!decoded || !decoded.id) return null;

    const user = await queryOne<AuthUser>(
      `SELECT id, name, email, phone, role, club_id, stadium_id, is_active, tokens_valid_after
       FROM users WHERE id = ?`,
      [decoded.id]
    );
    if (!user) return null;
    if (!user.is_active) return null;

    // Token bekor qilish: parol/rol o'zgarganda eski sessiyalar o'ladi.
    if (user.tokens_valid_after && decoded.iat) {
      const revokedAt = new Date(user.tokens_valid_after).getTime();
      if (Number(decoded.iat) * 1000 < revokedAt) return null;
    }
    return user;
  } catch {
    return null;
  }
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi (Token mavjud emas)' });
  }
  const token = authHeader.split(' ')[1];
  const user = await authenticateToken(token);
  if (!user) {
    return res.status(401).json({ error: "Yaroqsiz yoki muddati o'tgan sessiya" });
  }
  req.user = user;
  next();
}

export async function optionalAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const user = await authenticateToken(authHeader.split(' ')[1]);
    if (user) req.user = user;
  }
  next();
}

/** Berilgan rollardan birini talab qiladi. */
export function requireRole(allowedRoles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: "Ushbu amalni bajarish uchun sizda yetarli ruxsat yo'q" });
    }
    next();
  };
}

/** Middleware: autentifikatsiya qilingan foydalanuvchining darajasi >= min. */
export function requireMinLevel(min: Role) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
    if (!hasMinLevel(req.user.role, min)) {
      return res.status(403).json({ error: "Ushbu amalni bajarish uchun ruxsat darajangiz yetarli emas" });
    }
    next();
  };
}

/**
 * Rate-limit bucket'lar uchun TASDIQLANGAN identity — faqat JWT signature'i
 * tekshiriladi (DB so'rovsiz, arzon). Token yaroqsiz bo'lsa `null`.
 */
export function verifiedUserIdFromRequest(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET, JWT_VERIFY_OPTS) as any;
    return typeof decoded?.id === 'string' && decoded.id ? decoded.id : null;
  } catch {
    return null;
  }
}

export { JWT_SECRET };
