import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { BookingError, cashierSell } from '@/lib/booking';
import { prisma } from '@/lib/db';

const allowed = new Set(['CASHIER', 'CLUB_ADMIN', 'SUPER_ADMIN']);

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || !allowed.has(user.role)) return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403 });
  const shift = await prisma.shift.findFirst({ where: { cashierId: user.id, closedAt: null } });
  if (!shift) return NextResponse.json({ error: 'Avval smenani oching' }, { status: 400 });
  const body = await request.json().catch(() => null) as {
    matchId?: string; sectorId?: string; qty?: number; method?: 'CASH' | 'CARD';
  } | null;
  try {
    const result = await cashierSell({
      cashierId: user.id,
      shiftId: shift.id,
      matchId: body?.matchId || '',
      sectorId: body?.sectorId || '',
      qty: Number(body?.qty || 1),
      method: body?.method === 'CARD' ? 'CARD' : 'CASH',
    });
    return NextResponse.json({
      orderId: result.orderId,
      total: result.total,
      codes: result.tickets.map((ticket) => ticket.code),
    });
  } catch (error) {
    if (error instanceof BookingError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error(error);
    return NextResponse.json({ error: 'Sotuv o‘tmadi' }, { status: 500 });
  }
}
