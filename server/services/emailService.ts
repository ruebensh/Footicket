import nodemailer, { Transporter } from 'nodemailer';
import { EXPOSED, LOCAL_DEV } from '../lib/envSecurity.ts';

// ─── Email xizmati (OTP: ro'yxat / parol tiklash) ───────────────────────────
// SMTP sozlanmagan bo'lsa:
//   - LOCAL_DEV'da kodni KONSOLGA chiqaramiz (dev'da sinash uchun);
//   - EXPOSED muhitda yuborish FAIL bo'ladi (fail-closed) — jimgina "yuborildi"
//     deb ko'rsatib, foydalanuvchini kutishga tashlab qo'ymaymiz.

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (transporter) return transporter;
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  if (!host && !(user && pass)) return null;
  transporter = nodemailer.createTransport({
    host: host || undefined,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: user ? { user, pass } : undefined,
  });
  return transporter;
}

export function isEmailConfigured(): boolean {
  return getTransporter() !== null;
}

export async function sendMail(to: string, subject: string, html: string, text: string): Promise<void> {
  const tx = getTransporter();
  if (!tx) {
    if (LOCAL_DEV) {
      console.log(`📧 [DEV EMAIL] to=${to} subject="${subject}"\n${text}`);
      return;
    }
    throw Object.assign(new Error("Email xizmati sozlanmagan (SMTP)"), { status: 503 });
  }
  await tx.sendMail({
    from: process.env.MAIL_FROM || 'Footicket <no-reply@footicket.uz>',
    to,
    subject,
    html,
    text,
  });
}

/** Tasdiqlash kodini emailga yuboradi (HTML + matn). */
export async function sendVerificationCodeEmail(email: string, code: string, type: string): Promise<void> {
  const title = type === 'RESET' ? 'Parolni tiklash kodi' : "Ro'yxatdan o'tishni tasdiqlash kodi";
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
      <h2 style="color:#0B5FFF">Footicket</h2>
      <p>${title}:</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p>
      <p style="color:#667">Kod 15 daqiqa amal qiladi. Agar siz so'ramagan bo'lsangiz, xabarni e'tiborsiz qoldiring.</p>
    </div>`;
  const text = `${title}: ${code}\nKod 15 daqiqa amal qiladi.`;
  await sendMail(email, `${title} — Footicket`, html, text);
}

if (EXPOSED && !isEmailConfigured()) {
  console.warn("⚠️  [exposed] Email (SMTP) sozlanmagan — ro'yxatdan o'tish/parol tiklash ishlamaydi.");
}
