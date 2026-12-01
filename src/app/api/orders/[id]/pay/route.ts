import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { BookingError, payOrder } from '@/lib/booking';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Avval kiring' }, { status: 401 });
  const { id } = await context.params;
  const body = await request.json().catch(() => ({})) as { method?: 'CARD' | 'CASH' };
  try {
    await payOrder(user.id, id, body.method === 'CASH' ? 'CASH' : 'CARD');
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof BookingError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error(error);
    return NextResponse.json({ error: 'To‘lov o‘tmadi' }, { status: 500 });
  }
}
