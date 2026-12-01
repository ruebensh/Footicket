import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { BookingError, holdSeats } from '@/lib/booking';

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Avval kiring' }, { status: 401 });
  const body = await request.json().catch(() => null) as { matchId?: string; seatIds?: string[] } | null;
  try {
    const order = await holdSeats(user.id, body?.matchId || '', body?.seatIds || []);
    return NextResponse.json({ orderId: order.id });
  } catch (error) {
    if (error instanceof BookingError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error(error);
    return NextResponse.json({ error: 'Joy band qilinmadi' }, { status: 500 });
  }
}
