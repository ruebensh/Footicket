// ─── Yashirin panel yo'llari (security-by-obscurity) ───────────────────────
// Boshqaruv panellari taxmin qilinmaydigan kodsimon manzillarda yashaydi.
// Bu HAQIQIY xavfsizlik chegarasi EMAS (asosiysi: rol + step-up auth) — lekin
// avtomatik skanerlar va "qiziqqan" mijozlarni kamaytiradi.
//
// MUHIM: bu qiymatlar `src/lib/utils.ts` dagi nusxa bilan BIR XIL bo'lishi shart.

export const ADMIN_PANEL_PATH = '/ft-adm-4h7k2m';
export const CLUB_PANEL_PATH = '/ft-club-9p3x6v';
export const CASHIER_PANEL_PATH = '/ft-kassa-2w8n5r';
export const GATE_PANEL_PATH = '/ft-scan-6t1q4z';

export const HIDDEN_PANEL_PATHS = [
  ADMIN_PANEL_PATH,
  CLUB_PANEL_PATH,
  CASHIER_PANEL_PATH,
  GATE_PANEL_PATH,
];

/** SPA fallback uchun birinchi segmentlar ro'yxati (App.tsx KNOWN_SEGMENTS bilan mos). */
export const SPA_SEGMENTS = new Set<string>([
  '',
  'matches',
  'login',
  'register',
  'tickets',
  'checkout',
  'about',
  'contact',
  ...HIDDEN_PANEL_PATHS.map((p) => p.split('/')[1]),
]);
