import Link from 'next/link';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { som, when } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function TicketsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/tickets');
  const orders = await prisma.order.findMany({
    where: { userId: user.id, status: 'PAID', channel: 'ONLINE' },
    include: {
      match: { include: { stadium: true } },
      tickets: { include: { matchSeat: { include: { seat: { include: { sector: true } } } } } },
    },
    orderBy: { createdAt: 'desc' },
  });
  const qrs = new Map<string, string>();
  for (const order of orders) {
    for (const ticket of order.tickets) {
      qrs.set(ticket.id, await QRCode.toDataURL(ticket.code, { margin: 1, width: 200 }));
    }
  }

  return (
    <div style={{ marginTop: 22, display: 'grid', gap: 12 }}>
      <h1>Mening chiptalarim</h1>
      {orders.length === 0 ? <p className="muted">Hali chipta yo‘q. <Link href="/">O‘yin tanlang</Link>.</p> : null}
      {orders.map((order) => (
        <section key={order.id} className="card" style={{ display: 'grid', gap: 12 }}>
          <div>
            <strong>{order.match.homeTeam} — {order.match.awayTeam}</strong>
            <p className="muted">{when(order.match.kickoff)} · {order.match.stadium.name} · {som(order.total)}</p>
          </div>
          {order.tickets.map((ticket) => (
            <div key={ticket.id} className="ticket">
              <div>
                <p style={{ margin: 0 }}>{ticket.matchSeat.seat.sector.name} · qator {ticket.matchSeat.seat.rowLabel}, joy {ticket.matchSeat.seat.number}</p>
                <p style={{ fontFamily: 'ui-monospace, monospace' }}>{ticket.code}</p>
                <p className="muted">{ticket.status === 'USED' ? 'Ishlatilgan' : 'Yaroqli'}</p>
              </div>
              <img className="qr" alt="" src={qrs.get(ticket.id)} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
