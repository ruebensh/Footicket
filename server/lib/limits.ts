// ============================================================================
//  limits.ts — LIMITLARNING YAGONA RO'YXAT MANBASI.
//
//  Bu fayldagi qiymatlar:
//    1) server.ts rate limiter'larini QURADI,
//    2) booking/seat-logika'dagi siyosat raqamlarini beradi (LOCK_MINUTES,
//       MAX_TICKETS, ...),
//    3) GET /api/security orqali FRONTEND'GA chiqariladi — foydalanuvchi
//       limitlarni KO'RADI (taxmin qilmaydi).
//
//  Qo'shish qoidasi: yangi limiter/limit qo'shsangiz, shu yerga ham yozing.
// ============================================================================

/** Sekund/daqiqa hisoblagichlari. */
const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;

export interface LimitDef {
  /** Bucket oynasi (ms). */
  windowMs: number;
  /** Oyna ichidagi maksimal ruxsat etilgan urinishlar soni. */
  max: number;
  /** 429 holatida foydalanuvchiga ko'rsatiladigan xabar. */
  message: string;
  /** UI hint: oynaning qisqa tavsifi. */
  windowLabel: string;
}

const def = (
  windowMs: number,
  max: number,
  message: string,
  windowLabel: string,
): LimitDef => ({ windowMs, max, message, windowLabel });

// ── Autentifikatsiya / urinishlar ────────────────────────────────────────────
export const AUTH_LIMITS = {
  /** Parol bilan kirish: IP/identity bo'yicha. */
  login: def(15 * MIN, 30, "Kirish urinishlari chegarasi oshdi. 15 daqiqadan so'ng qayta urinib ko'ring.", '15 daqiqa'),
  /** Step-up (parolni qayta kiritish) — eng qat'iy. */
  stepup: def(15 * MIN, 8, "Tasdiqlash urinishlari chegarasi oshdi. 15 daqiqadan so'ng qayta urinib ko'ring.", '15 daqiqa'),
  /** Barcha /api/auth yozuvlari uchun umumiy budjet. */
  authWide: def(15 * MIN, 100, "Juda ko'p urinish. Birozdan so'ng qayta urinib ko'ring.", '15 daqiqa'),
  /** Bir emailga kod yuborish (identity + maqsadli email). */
  codeSend: def(HOUR, 10, "Kod yuborish chegarasi oshdi. 1 soatdan so'ng urinib ko'ring.", '1 soat'),
  /** Bir xil identity+email juftligi uchun majburiy pauza. */
  codeCooldown: def(30 * SEC, 1, "Bu email'ga kod yuborish uchun juda tez — 30 soniya kuting.", '30 soniya'),
};

/** OTP (email) kodini tekshirish siyosati — KOD qatori bo'yicha. */
export const OTP_POLICY = {
  maxAttempts: 5,
  lockMs: 15 * MIN,
  ttlMs: 15 * MIN,
};

/**
 * Hisob-darajasidagi kirish qulfi — IP emas, MAQSADLI HISOB bo'yicha.
 * Proksi rotatsiyasi bu qatlamni chetlab o'tolmaydi.
 */
export const LOGIN_GUARD_POLICY = {
  userMaxFails: 10,
  userLockMin: 15,
  userWindowMin: 15,
  /** Imtiyozli (xodim) hisob: ancha qat'iy. */
  privMaxFails: 5,
  privLockMin: 60,
  privWindowMin: 60,
};

// ── Chipta sotish / bron siyosati (E.5 bo'limi) ──────────────────────────────
export const BOOKING_POLICY = {
  /** Bitta o'yinga ruxsat etilgan maksimal chipta (bir foydalanuvchi). */
  maxTicketsPerMatch: 5,
  /** Joy band qilish (LOCKED) dastlabki muddati (daqiqa). */
  lockMinutes: 10,
  /** Uzaytirish miqdori (daqiqa) — faqat 1 marta. */
  extendMinutes: 5,
  /** Uzaytirish oynasi ochiladigan chegara (soniya qolganда). */
  extendWindowSeconds: 90,
  /** "To'lash" bosilgach qat'iy tranzaksiya oynasi (daqiqa). */
  paymentWindowMinutes: 5,
  /** Anti-hoarding: ketma-ket muvaffaqiyatsiz urinishlar soni. */
  failLimit: 4,
  /** Bloklanish shu soatgacha (Toshkent vaqti bilan, kun oxiri). */
  blockUntilHour: 23,
  /** Kassadan tezkor sotuv: bir amalda maksimal joy. */
  cashierMaxQty: 6,
};

// ── Bron / kassa / skan budjetlari ───────────────────────────────────────────
export const BOOKING_LIMITS = {
  /** Joyni band qilish (hold) urinishlari. */
  hold: def(MIN, 30, "Joy band qilish urinishlari chegarasi oshdi — birozdan so'ng urinib ko'ring.", '1 daqiqa'),
  /** Buyurtma to'lovi (pay). */
  pay: def(MIN, 20, "To'lov urinishlari chegarasi oshdi — birozdan so'ng urinib ko'ring.", '1 daqiqa'),
  /** Vaqtni uzaytirish (extend). */
  extend: def(MIN, 10, "Uzaytirish urinishlari chegarasi oshdi — birozdan so'ng urinib ko'ring.", '1 daqiqa'),
  /** Chipta tekshirish (gate scan) — nazoratchi uchun keng budjet. */
  scan: def(MIN, 120, "Skanerlash chegarasi oshdi — birozdan so'ng urinib ko'ring.", '1 daqiqa'),
  /** Kassa sotuvi. */
  cashier: def(MIN, 60, "Kassa amallari chegarasi oshdi — birozdan so'ng urinib ko'ring.", '1 daqiqa'),
  /** Smena amallari (open/close). */
  shift: def(HOUR, 30, "Smena amallari chegarasi oshdi — birozdan so'ng urinib ko'ring.", '1 soat'),
};

// ── Qolgan maxsus budjetlar ─────────────────────────────────────────────────
export const MISC_LIMITS = {
  /** Umumiy mutatsiya guardi (admin CRUD va h.k. yozuvlar). */
  mutate: def(15 * MIN, 120, "Juda ko'p amallar. Birozdan so'ng urinib ko'ring.", '15 daqiqa'),
  /** Terminal/skriptli mijozlar budjeti. */
  scripted: def(15 * MIN, 300, "Terminal/skript orqali so'rovlar chegarasi oshdi. Brauzerda davom eting yoki 15 daqiqadan so'ng urinib ko'ring.", '15 daqiqa'),
  scriptedBurst: def(MIN, 60, "Juda tez so'rovlar — biroz kuting.", '1 daqiqa'),
  /** Qidir tizimi botlari (keng budjet). */
  bot: def(15 * MIN, 4000, "Qidir tizimi budjeti tugadi. Birozdan so'ng qayting.", '15 daqiqa'),
};

// ── FRONTEND'GA ochiq chiqaradigan qatlam ────────────────────────────────────
export function publicLimits() {
  return {
    auth: {
      loginPerWindow: AUTH_LIMITS.login.max,
      loginWindowLabel: AUTH_LIMITS.login.windowLabel,
      codeSendPerWindow: AUTH_LIMITS.codeSend.max,
      codeSendWindowLabel: AUTH_LIMITS.codeSend.windowLabel,
      codeCooldownSec: Math.round(AUTH_LIMITS.codeCooldown.windowMs / SEC),
      otpMaxAttempts: OTP_POLICY.maxAttempts,
      otpLockMin: Math.round(OTP_POLICY.lockMs / MIN),
      otpTtlMin: Math.round(OTP_POLICY.ttlMs / MIN),
    },
    booking: {
      maxTicketsPerMatch: BOOKING_POLICY.maxTicketsPerMatch,
      lockMinutes: BOOKING_POLICY.lockMinutes,
      extendMinutes: BOOKING_POLICY.extendMinutes,
      extendWindowSec: BOOKING_POLICY.extendWindowSeconds,
      paymentWindowMinutes: BOOKING_POLICY.paymentWindowMinutes,
      failLimit: BOOKING_POLICY.failLimit,
      blockUntilHour: BOOKING_POLICY.blockUntilHour,
    },
  };
}
