import { queryOne, runQuery } from '../db/database.ts';
import { LOGIN_GUARD_POLICY } from '../lib/limits.ts';
import { isStaffRole } from '../auth/session.ts';

// ─── Hisob-darajasidagi kirish qulfi ────────────────────────────────────────
// Rate limiter IP/identity bo'yicha ishlaydi; bu qatlam esa MAQSADLI HISOB
// bo'yicha ishlaydi — proksi rotatsiyasi uni chetlab o'tolmaydi. Durable.

export function loginPrincipal(email: string): string {
  return `email:${email.trim().toLowerCase()}`;
}

export interface LoginGuardState {
  allowed: boolean;
  retryAfterSec?: number;
}

/** Shu principal hozir bloklanganmi? */
export async function checkLoginAllowed(principal: string): Promise<LoginGuardState> {
  const row = await queryOne<{ locked_until: string | null }>(
    'SELECT locked_until FROM security_attempts WHERE principal = ?',
    [principal]
  );
  if (row?.locked_until) {
    const until = new Date(row.locked_until).getTime();
    if (until > Date.now()) {
      return { allowed: false, retryAfterSec: Math.ceil((until - Date.now()) / 1000) };
    }
  }
  return { allowed: true };
}

/**
 * Muvaffaqiyatsiz kirishni qayd etadi. Chegaradan oshsa — qulf qo'yadi.
 * Imtiyozli (xodim) hisoblar ancha qat'iy.
 */
export async function recordLoginFailure(
  principal: string,
  role?: string | null
): Promise<{ locked: boolean; lockedUntil?: Date }> {
  const privileged = isStaffRole(role);
  const maxFails = privileged ? LOGIN_GUARD_POLICY.privMaxFails : LOGIN_GUARD_POLICY.userMaxFails;
  const lockMin = privileged ? LOGIN_GUARD_POLICY.privLockMin : LOGIN_GUARD_POLICY.userLockMin;
  const windowMin = privileged ? LOGIN_GUARD_POLICY.privWindowMin : LOGIN_GUARD_POLICY.userWindowMin;

  const now = Date.now();
  const row = await queryOne<{ fail_count: number; window_start: string; locked_until: string | null }>(
    'SELECT fail_count, window_start, locked_until FROM security_attempts WHERE principal = ?',
    [principal]
  );

  let failCount = 1;
  let windowStart = new Date(now);
  if (row) {
    const ws = new Date(row.window_start).getTime();
    const withinWindow = now - ws < windowMin * 60 * 1000;
    failCount = withinWindow ? row.fail_count + 1 : 1;
    windowStart = withinWindow ? new Date(row.window_start) : new Date(now);
  }

  let lockedUntil: Date | null = null;
  if (failCount >= maxFails) {
    lockedUntil = new Date(now + lockMin * 60 * 1000);
  }

  await runQuery(
    `INSERT INTO security_attempts (principal, fail_count, window_start, locked_until)
     VALUES (?, ?, ?, ?)
     ON CONFLICT (principal) DO UPDATE SET
       fail_count = EXCLUDED.fail_count,
       window_start = EXCLUDED.window_start,
       locked_until = EXCLUDED.locked_until`,
    [principal, failCount, windowStart.toISOString(), lockedUntil ? lockedUntil.toISOString() : null]
  );

  return { locked: !!lockedUntil, lockedUntil: lockedUntil ?? undefined };
}

/** Muvaffaqiyatli kirishdan keyin hisoblagichni tozalaydi. */
export async function clearLoginGuard(principal: string): Promise<void> {
  await runQuery('DELETE FROM security_attempts WHERE principal = ?', [principal]);
}
