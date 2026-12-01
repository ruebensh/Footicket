import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Role } from '@/types';

/** Tailwind sinflarini xavfsiz birlashtirish. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// ─── Yashirin panel yo'llari ───────────────────────────────────────────────
// MUHIM: bu qiymatlar `server/hiddenPaths.ts` bilan BIR XIL bo'lishi shart.
export const ADMIN_PANEL_PATH = '/ft-adm-4h7k2m';
export const CLUB_PANEL_PATH = '/ft-club-9p3x6v';
export const CASHIER_PANEL_PATH = '/ft-kassa-2w8n5r';
export const GATE_PANEL_PATH = '/ft-scan-6t1q4z';

// ─── Rollar ────────────────────────────────────────────────────────────────
export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'Platforma rahbari',
  CLUB_ADMIN: 'Klub menejeri',
  CASHIER: 'Kassir',
  CONTROLLER: 'Nazoratchi',
  FAN: 'Muxlis',
};

export const ROLE_LEVEL: Record<Role, number> = {
  FAN: 0,
  CONTROLLER: 20,
  CASHIER: 30,
  CLUB_ADMIN: 50,
  SUPER_ADMIN: 60,
};

export function isStaffRole(role?: string | null): boolean {
  return !!role && role !== 'FAN' && (ROLE_LEVEL[role as Role] ?? -1) >= ROLE_LEVEL.CONTROLLER;
}

export function hasMinLevel(role: string | null | undefined, min: Role): boolean {
  if (!role) return false;
  return (ROLE_LEVEL[role as Role] ?? -1) >= ROLE_LEVEL[min];
}

/** Foydalanuvchi roli uchun asosiy panel yo'li (yo'q bo'lsa null). */
export function panelPathForRole(role?: Role | null): string | null {
  switch (role) {
    case 'SUPER_ADMIN':
      return ADMIN_PANEL_PATH;
    case 'CLUB_ADMIN':
      return CLUB_PANEL_PATH;
    case 'CASHIER':
      return CASHIER_PANEL_PATH;
    case 'CONTROLLER':
      return GATE_PANEL_PATH;
    default:
      return null;
  }
}

// ─── Formatlash ────────────────────────────────────────────────────────────
export function formatSom(value: number | null | undefined): string {
  const n = Number(value || 0);
  return `${new Intl.NumberFormat('uz-UZ').format(n)} so'm`;
}

export function formatSomShort(value: number | null | undefined): string {
  const n = Number(value || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)} mln`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} ming`;
  return String(n);
}

const TZ = 'Asia/Tashkent';

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('uz-UZ', {
    timeZone: TZ,
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('uz-UZ', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

/** Toshkent vaqti bilan qisqa "hafta kuni, sana" ko'rinishi. */
export function formatWeekday(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('uz-UZ', { timeZone: TZ, weekday: 'short' });
}

/** Millisekundni `mm:ss` ko'rinishida chiqaradi (teskari sanoq uchun). */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** O'yin holati uchun o'zbekcha yorliq. */
export function matchStatusLabel(status: string): string {
  switch (status) {
    case 'SCHEDULED':
      return 'Rejalashtirilgan';
    case 'ON_SALE':
      return 'Sotuvda';
    case 'LIVE':
      return 'Jonli';
    case 'FINISHED':
      return 'Tugagan';
    case 'CANCELLED':
      return 'Bekor qilingan';
    default:
      return status;
  }
}

export const SECTOR_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Faol',
  UNDER_MAINTENANCE: "Ta'mirda",
  CLOSED: 'Yopiq',
  RESERVED: 'Bron qilingan',
  AWAY_FANS: 'Mehmon muxlislar',
};

export const SECTOR_KIND_LABEL: Record<string, string> = {
  STANDARD: 'Standart',
  VIP_SEATS: 'VIP o\'rindiqlar',
  VIP_SKYBOX: 'VIP kabina',
  FAN_ZONE: 'Fan-zona',
};

export const SECTOR_SIDE_LABEL: Record<string, string> = {
  EAST: 'Sharq',
  WEST: "G'arb",
  NORTH: 'Shimol',
  SOUTH: 'Janub',
};
