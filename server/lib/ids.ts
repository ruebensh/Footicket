import crypto from 'crypto';

/** Qisqa, prefiksli, kollisionga chidamli ID generatori (BIGINT/SERIAL o'rniga). */
export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(9).toString('hex')}`;
}

/** 6 xonali raqamli OTP kodi. */
export function newOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

/** Chipta kodi — chalg'ituvchi harflarsiz alifbo (I/O/0/1 yo'q). */
export function newTicketCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'FT-';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}
