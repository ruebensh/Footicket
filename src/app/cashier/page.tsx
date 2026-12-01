import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CashierDesk } from '@/components/CashierDesk';
import { getSessionUser } from '@/lib/auth';
import { releaseExpired } from '@/lib/booking';
import { prisma } from '@/lib/db';
import { som, when } from '@/lib/format';

export const dynamic = 'force-dynamic';

const allowed = new Set(['CASHIER', 'CLUB_ADMIN', 'SUPER_ADMIN']);

export default async function CashierPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/cashier');
  if (!allowed.has(user.role)) {
    return <div className="card" style={{ marginTop: 24 }}><h1>Kassa yopiq</h1><p>Bu sahifa kassir uchun.</p></div>;
  }
  await releaseExpired();
  const shift = await prisma.shift.findFirst({
    where: { cashierId: user.id, closedAt: null },
    include: {
      orders: {
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { tickets: true, match: true },
      },
    },
  });
  const matches = await prisma.match.findMany({
    include: { prices: { include: { sector: true } }, seats: { include: { seat: true } } },
    orderBy: { kickoff: 'asc' },
  });

  const desk = matches.map((match) => ({
    id: match.id,
    title: `${match.homeTeam} — ${match.awayTeam}`,
    sectors: match.prices.map((price) => ({
      id: price.sectorId,
      name: price.sector.name,
      price: price.price,
      available: match.seats.filter((seat) => seat.seat.sectorId === price.sectorId && seat.status === 'AVAILABLE').length,
    })),
  }));

  return (
    <div style={{ marginTop: 22, display: 'grid', gap: 14 }}>
      <div>
        <h1 style={{ marginBottom: 4 }}>Kassa</h1>
        <p className="muted">{user.name}. Tezkor sotuv yonma-yon joylarni o‘zi tanlaydi.</p>
      </div>
      {shift ? (
        <div className="card row">
          <span>Naqd: <strong>{som(shift.cashTotal)}</strong></span>
          <span>Karta: <strong>{som(shift.cardTotal)}</strong></span>
          <span>Jami: <strong>{som(shift.cashTotal + shift.cardTotal)}</strong></span>
        </div>
      ) : null}
      <CashierDesk open={Boolean(shift)} matches={desk} />
      {shift && shift.orders.length > 0 ? (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Shu smenadagi chiptalar</h2>
          {shift.orders.map((order) => (
            <p key={order.id}>
              {when(order.createdAt)} · {order.match.homeTeam} — {order.match.awayTeam} · {som(order.total)} · {order.tickets.map((ticket) => ticket.code).join(', ')}
            </p>
          ))}
          <Link href="/gate">Nazorat sahifasida tekshirish</Link>
        </div>
      ) : null}
    </div>
  );
}
