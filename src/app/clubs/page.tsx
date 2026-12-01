import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function ClubsPage() {
  const clubs = await prisma.club.findMany({ orderBy: { name: 'asc' } });
  return (
    <div style={{ marginTop: 22 }}>
      <h1>Klublar</h1>
      <div className="grid-matches">
        {clubs.map((club) => (
          <article key={club.id} className="card row">
            <span className="crest" style={{ background: club.color }}>{club.shortName}</span>
            <div>
              <strong>{club.name}</strong>
              <p className="muted" style={{ margin: 0 }}>{club.city}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
