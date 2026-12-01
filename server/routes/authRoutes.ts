import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { serverError } from '../lib/error.ts';
import { queryOne, runQuery } from '../db/database.ts';
import { newId, newOtpCode } from '../lib/ids.ts';
import {
  AuthRequest,
  Role,
  generateToken,
  generateStepUpToken,
  requireAuth,
} from '../auth/session.ts';
import {
  loginPrincipal,
  checkLoginAllowed,
  recordLoginFailure,
  clearLoginGuard,
} from '../services/loginGuard.ts';
import { sendVerificationCodeEmail, isEmailConfigured } from '../services/emailService.ts';
import { OTP_POLICY } from '../lib/limits.ts';
import { LOCAL_DEV } from '../lib/envSecurity.ts';

const router = Router();

const emailField = z.string().min(3).max(254);
const passwordField = z.string().min(6).max(200);

function bad(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

interface UserRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  club_id: string | null;
  stadium_id: string | null;
  is_active: number;
  password_hash?: string | null;
}

function publicUser(u: UserRow) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    club_id: u.club_id,
    stadium_id: u.stadium_id,
  };
}

// ─── OTP kodlarini yaratish/iste'mol qilish ────────────────────────────────

async function issueCode(email: string, type: 'REGISTER' | 'RESET'): Promise<void> {
  if (!isEmailConfigured() && !LOCAL_DEV) {
    throw bad("Email xizmati sozlanmagan — kod yuborib bo'lmaydi", 503);
  }
  const code = newOtpCode();
  const expiresAt = new Date(Date.now() + OTP_POLICY.ttlMs);
  // Eski kodlarni tozalab, yangisini yozamiz.
  await runQuery('DELETE FROM email_verification_codes WHERE email = ? AND type = ?', [email, type]);
  await runQuery(
    `INSERT INTO email_verification_codes (id, email, code, type, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [newId('otp'), email, code, type, expiresAt.toISOString()]
  );
  await sendVerificationCodeEmail(email, code, type);
}

async function consumeCode(email: string, code: string, type: 'REGISTER' | 'RESET'): Promise<void> {
  const row = await queryOne<{ id: string; attempt_count: number; locked_until: string | null; expires_at: string }>(
    `SELECT id, attempt_count, locked_until, expires_at FROM email_verification_codes
     WHERE email = ? AND type = ? ORDER BY created_at DESC LIMIT 1`,
    [email, type]
  );
  if (!row) throw bad("Kod topilmadi — qaytadan so'rang");

  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    const retry = Math.ceil((new Date(row.locked_until).getTime() - Date.now()) / 1000);
    throw bad(`Juda ko'p xato urinish. ${retry} soniyadan so'ng qayta urinib ko'ring.`, 429);
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw bad("Kod muddati o'tgan — qaytadan so'rang");
  }

  const stored = await queryOne<{ code: string }>('SELECT code FROM email_verification_codes WHERE id = ?', [row.id]);
  if (!stored || stored.code !== String(code).trim()) {
    const attempts = row.attempt_count + 1;
    if (attempts >= OTP_POLICY.maxAttempts) {
      const lockedUntil = new Date(Date.now() + OTP_POLICY.lockMs);
      await runQuery('UPDATE email_verification_codes SET attempt_count = ?, locked_until = ? WHERE id = ?', [
        attempts, lockedUntil.toISOString(), row.id,
      ]);
      throw bad('Juda ko‘p xato urinish — kod bloklandi. Qaytadan so‘rang.', 429);
    }
    await runQuery('UPDATE email_verification_codes SET attempt_count = ? WHERE id = ?', [attempts, row.id]);
    const left = OTP_POLICY.maxAttempts - attempts;
    throw Object.assign(bad(`Kod noto‘g‘ri. Yana ${left} ta urinish qoldi.`), { attemptsLeft: left });
  }

  await runQuery('DELETE FROM email_verification_codes WHERE id = ?', [row.id]);
}

// ─── POST /api/auth/login ──────────────────────────────────────────────────
const loginSchema = z.object({ email: emailField, password: z.string().min(1).max(200) });

router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Email va parol kiritilishi shart' });

    const email = normalizeEmail(parsed.data.email);
    const principal = loginPrincipal(email);

    const guard = await checkLoginAllowed(principal);
    if (!guard.allowed) {
      res.setHeader('Retry-After', String(guard.retryAfterSec || 60));
      return res.status(429).json({
        error: `Kirish vaqtincha bloklangan. ${guard.retryAfterSec} soniyadan so'ng urinib ko'ring.`,
        retryAfterSec: guard.retryAfterSec,
      });
    }

    const user = await queryOne<UserRow>(
      `SELECT id, name, email, phone, role, club_id, stadium_id, is_active, password_hash
       FROM users WHERE email = ?`,
      [email]
    );

    const ok = user?.password_hash ? await bcrypt.compare(parsed.data.password, user.password_hash) : false;
    if (!user || !ok) {
      const r = await recordLoginFailure(principal, user?.role);
      if (r.locked) {
        return res.status(429).json({ error: "Juda ko'p muvaffaqiyatsiz urinish — hisob vaqtincha bloklandi." });
      }
      return res.status(401).json({ error: "Email yoki parol noto'g'ri" });
    }
    if (!user.is_active) {
      return res.status(403).json({ error: 'Hisob faol emas' });
    }

    await clearLoginGuard(principal);
    const token = generateToken({ id: user.id, role: user.role });
    return res.json({ token, user: publicUser(user) });
  } catch (err) {
    serverError(res, err);
  }
});

// ─── GET /api/auth/me ──────────────────────────────────────────────────────
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const u = req.user!;
    return res.json({ user: publicUser(u as unknown as UserRow) });
  } catch (err) {
    serverError(res, err);
  }
});

// ─── POST /api/auth/logout ─────────────────────────────────────────────────
// JWT stateless — bekor qilish `tokens_valid_after`ni yangilash bilan bo'ladi.
router.post('/logout', requireAuth, async (req: AuthRequest, res) => {
  try {
    await runQuery('UPDATE users SET tokens_valid_after = NOW() WHERE id = ?', [req.user!.id]);
    return res.json({ ok: true });
  } catch (err) {
    serverError(res, err);
  }
});

// ─── POST /api/auth/stepup ─────────────────────────────────────────────────
router.post('/stepup', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = z.object({ password: z.string().min(1).max(200) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Parol kiritilishi shart' });

    const row = await queryOne<{ password_hash: string | null }>(
      'SELECT password_hash FROM users WHERE id = ?',
      [req.user!.id]
    );
    const ok = row?.password_hash ? await bcrypt.compare(parsed.data.password, row.password_hash) : false;
    if (!ok) return res.status(401).json({ error: "Parol noto'g'ri" });

    return res.json({ token: generateStepUpToken({ id: req.user!.id, role: req.user!.role }) });
  } catch (err) {
    serverError(res, err);
  }
});

// ─── POST /api/auth/register/send-code ─────────────────────────────────────
router.post('/register/send-code', async (req, res) => {
  try {
    const email = normalizeEmail((req.body || {}).email);
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Email formati noto‘g‘ri' });

    const existing = await queryOne('SELECT 1 FROM users WHERE email = ?', [email]);
    if (existing) return res.status(409).json({ error: 'Bu email allaqachon ro‘yxatdan o‘tgan' });

    await issueCode(email, 'REGISTER');
    return res.json({ ok: true, message: 'Tasdiqlash kodi emailga yuborildi' });
  } catch (err) {
    serverError(res, err);
  }
});

// ─── POST /api/auth/register ───────────────────────────────────────────────
const registerSchema = z.object({
  email: emailField,
  code: z.string().min(4).max(8),
  name: z.string().min(2).max(80),
  password: passwordField,
  phone: z.string().max(30).optional(),
});

router.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Ism, email, kod va kamida 6 belgili parol kerak" });
    }
    const email = normalizeEmail(parsed.data.email);
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Email formati noto‘g‘ri' });

    const existing = await queryOne('SELECT 1 FROM users WHERE email = ?', [email]);
    if (existing) return res.status(409).json({ error: 'Bu email allaqachon ro‘yxatdan o‘tgan' });

    await consumeCode(email, parsed.data.code, 'REGISTER');

    const id = newId('usr');
    const hash = await bcrypt.hash(parsed.data.password, 10);
    await runQuery(
      `INSERT INTO users (id, name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?, 'FAN')`,
      [id, parsed.data.name.trim(), email, parsed.data.phone?.trim() || null, hash]
    );

    const token = generateToken({ id, role: 'FAN' });
    return res.status(201).json({
      token,
      user: { id, name: parsed.data.name.trim(), email, phone: parsed.data.phone || null, role: 'FAN', club_id: null, stadium_id: null },
    });
  } catch (err) {
    serverError(res, err);
  }
});

// ─── POST /api/auth/forgot-password/send-code ──────────────────────────────
router.post('/forgot-password/send-code', async (req, res) => {
  try {
    const email = normalizeEmail((req.body || {}).email);
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Email formati noto‘g‘ri' });

    // Email mavjudligini SIZDIRMAYMIZ — har doim bir xil javob.
    const user = await queryOne('SELECT 1 FROM users WHERE email = ?', [email]);
    if (user) await issueCode(email, 'RESET');
    return res.json({ ok: true, message: 'Agar email ro‘yxatdan o‘tgan bo‘lsa, kod yuborildi' });
  } catch (err) {
    serverError(res, err);
  }
});

// ─── POST /api/auth/forgot-password/reset ──────────────────────────────────
router.post('/forgot-password/reset', async (req, res) => {
  try {
    const parsed = z.object({ email: emailField, code: z.string().min(4).max(8), password: passwordField }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Kod va kamida 6 belgili yangi parol kerak" });

    const email = normalizeEmail(parsed.data.email);
    const user = await queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [email]);
    if (!user) return res.status(400).json({ error: 'Kod noto‘g‘ri' });

    await consumeCode(email, parsed.data.code, 'RESET');

    const hash = await bcrypt.hash(parsed.data.password, 10);
    // tokens_valid_after — eski sessiyalarni bekor qiladi.
    await runQuery('UPDATE users SET password_hash = ?, tokens_valid_after = NOW(), updated_at = NOW() WHERE id = ?', [hash, user.id]);
    return res.json({ ok: true, message: 'Parol yangilandi — endi kirishingiz mumkin' });
  } catch (err) {
    serverError(res, err);
  }
});

export default router;
