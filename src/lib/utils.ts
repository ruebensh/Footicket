// Footicket umumiy yordamchilari: yashirin panel yo'llari, format funksiyalari.

/**
 * Yashirin boshqaruv panel yo'llari (security-by-obscurity).
 * server/hiddenPaths.ts bilan BIR XIL bo'lishi shart — server SPA fallback'ni
 * shu segmentlar asosida hal qiladi.
 */
export const ADMIN_PANEL_PATH = '/ft-adm-4h7k2m';
export const CLUB_PANEL_PATH = '/ft-club-9p3x6v';
export const CASHIER_PANEL_PATH = '/ft-kassa-2w8n5r';
export const GATE_PANEL_PATH = '/ft-scan-6t1q4z';

/** Rolingizga mos panel yo'lini qaytaradi (staff uchun). */
export function panelPathForRole(role?: string | null): string | null {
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

/** Fanni (summani) O'zbek formatida ko'rsatadi: 12 500 so'm. */
export function som(amount?: number | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) return '';
  const n = Math.round(amount);
  return new Intl.NumberFormat('uz-UZ').format(n).replace(/,/g, ' ') + " so'm";
}

/** ISO sana ni kun/oy/soat formatida: "25 Dek, 19:30". */
export function when(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
  const day = d.getDate();
  const mon = months[d.getMonth()];
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${mon}, ${hh}:${mm}`;
}

/** Sanani faqat kun/oy formatida: "25 Dekabr". */
export function tashkentDay(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

/** Rol uchun o'zbekcha nom. */
export function roleLabel(role?: string | null): string {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'Super admin';
    case 'CLUB_ADMIN':
      return 'Klub admini';
    case 'CASHIER':
      return 'Kassir';
    case 'CONTROLLER':
      return 'Nazoratchi';
    case 'FAN':
      return 'Muxlis';
    default:
      return 'Foydalanuvchi';
  }
}
