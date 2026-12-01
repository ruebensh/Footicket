import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { CheckoutClient } from '@/components/CheckoutClient';
import { getSessionUser } from '@/lib/auth';
import { releaseExpired } from '@/lib/booking';
import { prisma } from '@/lib/db';
import { som, when } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=/checkout/${id}`);
  await releaseExpired();

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      match: { include: { stadium: true } },
      tickets: { include: { matchSeat: { include: { seat: { include: { sector: true } } } } } },
      seats: { include: { seat: { include: { sector: true } } } },
    },
  });
  if (!order || order.userId !== user.id) notFound();

  const qrs = await Promise.all(order.tickets.map(async (ticket) => ({
    id: ticket.id,
    src: await QRCode.toDataURL(ticket.code, { margin: 1, width: 220 }),
  })));
  const qrOf = new Map(qrs.map((item) => [item.id, item.src]));

  return (
    <div style={{ marginTop: 22, display: 'grid', gap: 14 }}>
      <div>
        <h1 style={{ marginBottom: 4 }}>{order.match.homeTeam} — {order.match.awayTeam}</h1>
        <p className="muted">{when(order.match.kickoff)} · {order.match.stadium.name}</p>
      </div>

      {order.status === 'PENDING' && order.expiresAt ? (
        <CheckoutClient
          orderId={order.id}
          total={order.total}
          expiresAt={order.expiresAt.toISOString()}
          extendUsed={order.extendUsed}
        />
      ) : null}

      {order.status === 'EXPIRED' ? (
        <div className="card">
          <h2>Vaqt tugadi</h2>
          <p className="muted">Joylar boshqa muxlislar uchun ochildi.</p>
          <Link className="btn" href={`/matches/${order.matchId}`}>Qayta tanlash</Link>
        </div>
      ) : null}

      {order.status === 'PAID' ? (
        <>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Chiptalar tayyor</h2>
            <p className="muted">Jami {som(order.total)} · {order.paymentMethod === 'CASH' ? 'naqd' : 'karta (demo)'}</p>
          </div>
          {order.tickets.map((ticket) => (
            <article key={ticket.id} className="card ticket">
              <div>
                <p className="muted">{ticket.matchSeat.seat.sector.name}</p>
                <h3 style={{ margin: '4px 0' }}>Qator {ticket.matchSeat.seat.rowLabel}, joy {ticket.matchSeat.seat.number}</h3>
                <p style={{ fontFamily: 'ui-monospace, monospace', fontSize: 20 }}>{ticket.code}</p>
                <p className="muted">{ticket.status === 'USED' ? 'Ishlatilgan' : 'Kirishga yaroqli'}</p>
              </div>
              <img className="qr" alt={ticket.code} src={qrOf.get(ticket.id)} />
            </article>
          ))}
        </>
      ) : null}
    </div>
  );
}
