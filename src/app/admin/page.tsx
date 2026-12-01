import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { som, when } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'SUPER_ADMIN' && user.role !== 'CLUB_ADMIN') {
    return <div className="card" style={{ marginTop: 24 }}><h1>Ruxsat yo‘q</h1></div>;
  }

  const [paid, orders, matches, fans] = await Promise.all([
    prisma.order.aggregate({ where: { status: 'PAID' }, _sum: { total: true }, _count: true }),
    prisma.order.findMany({
      where: { status: 'PAID' },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { user: true, match: true },
    }),
    prisma.match.count(),
    prisma.user.count({ where: { role: 'FAN' } }),
  ]);

  return (
    <div style={{ marginTop: 22, display: 'grid', gap: 14 }}>
      <h1>Boshqaruv</h1>
      <div className="grid-matches">
        <article className="card"><p className="muted">To‘langan buyurtmalar</p><h2>{paid._count}</h2></article>
        <article className="card"><p className="muted">Aylanma</p><h2>{som(paid._sum.total || 0)}</h2></article>
        <article className="card"><p className="muted">O‘yinlar / muxlislar</p><h2>{matches} / {fans}</h2></article>
      </div>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>So‘nggi sotuvlar</h2>
        {orders.length === 0 ? <p className="muted">Hali sotuv yo‘q.</p> : null}
        {orders.map((order) => (
          <p key={order.id}>
            {when(order.createdAt)} · {order.match.homeTeam} — {order.match.awayTeam} · {order.user.name} · {order.channel === 'CASHIER' ? 'kassa' : 'onlayn'} · {som(order.total)}
          </p>
        ))}
      </section>
    </div>
  );
}
