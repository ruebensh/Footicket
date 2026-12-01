import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { scanTicket } from '@/lib/booking';

const allowed = new Set(['CONTROLLER', 'CLUB_ADMIN', 'SUPER_ADMIN', 'CASHIER']);

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || !allowed.has(user.role)) return NextResponse.json({ ok: false, message: 'Ruxsat yo‘q' }, { status: 403 });
  const body = await request.json().catch(() => null) as { code?: string } | null;
  const result = await scanTicket(body?.code || '');
  const seat = result.ticket?.matchSeat;
  const detail = seat
    ? `${seat.match.homeTeam} — ${seat.match.awayTeam} · ${seat.seat.sector.name} · qator ${seat.seat.rowLabel}, joy ${seat.seat.number}`
    : undefined;
  return NextResponse.json({ ok: result.ok, message: result.message, detail });
}
