import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function StadiumsPage() {
  const stadiums = await prisma.stadium.findMany({ include: { sectors: true }, orderBy: { name: 'asc' } });
  return (
    <div style={{ marginTop: 22, display: 'grid', gap: 12 }}>
      <h1>Stadionlar</h1>
      {stadiums.map((stadium) => {
        const seats = stadium.sectors.reduce((sum, sector) => sum + sector.rows * sector.seatsPerRow, 0);
        return (
          <article key={stadium.id} className="card">
            <h2 style={{ marginTop: 0 }}>{stadium.name}</h2>
            <p className="muted">{stadium.city} · {stadium.country} · {stadium.template === 'OVAL' ? 'oval andaza' : 'to‘rtburchak andaza'}</p>
            <p>{seats} ta joy · {stadium.sectors.map((sector) => sector.name).join(', ')}</p>
          </article>
        );
      })}
    </div>
  );
}
