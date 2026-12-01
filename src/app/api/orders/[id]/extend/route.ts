import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { BookingError, extendOrder } from '@/lib/booking';

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Avval kiring' }, { status: 401 });
  const { id } = await context.params;
  try {
    const expiresAt = await extendOrder(user.id, id);
    return NextResponse.json({ expiresAt: expiresAt.toISOString() });
  } catch (error) {
    if (error instanceof BookingError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error(error);
    return NextResponse.json({ error: 'Uzaytirilmadi' }, { status: 500 });
  }
}
