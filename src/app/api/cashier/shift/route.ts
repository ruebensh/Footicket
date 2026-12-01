import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/db';

const allowed = new Set(['CASHIER', 'CLUB_ADMIN', 'SUPER_ADMIN']);

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || !allowed.has(user.role)) return NextResponse.json({ error: 'Ruxsat yo‘q' }, { status: 403 });
  const body = await request.json().catch(() => ({})) as { action?: string };
  const open = await prisma.shift.findFirst({ where: { cashierId: user.id, closedAt: null } });
  if (body.action === 'close') {
    if (!open) return NextResponse.json({ error: 'Ochiq smena yo‘q' }, { status: 400 });
    await prisma.shift.update({ where: { id: open.id }, data: { closedAt: new Date() } });
    return NextResponse.json({ ok: true });
  }
  if (open) return NextResponse.json({ ok: true, shiftId: open.id });
  const shift = await prisma.shift.create({ data: { cashierId: user.id } });
  return NextResponse.json({ ok: true, shiftId: shift.id });
}
