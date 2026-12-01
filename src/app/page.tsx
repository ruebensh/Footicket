import Link from 'next/link';
import { Countdown } from '@/components/Countdown';
import { prisma } from '@/lib/db';
import { releaseExpired } from '@/lib/booking';
import { when } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ comp?: string }>;
}) {
  await releaseExpired();
  const { comp } = await searchParams;
  const matches = await prisma.match.findMany({
    where: comp ? { competition: comp } : undefined,
    include: {
      stadium: true,
      seats: { select: { status: true } },
    },
    orderBy: { kickoff: 'asc' },
  });
  const hero = matches[0];

  return (
    <>
      {hero ? (
        <section className="hero">
          <p className="eyebrow">{hero.competition} · spotlight</p>
          <h1>{hero.homeTeam} <span>vs</span> {hero.awayTeam}</h1>
          <Countdown to={hero.kickoff.toISOString()} />
          <p className="muted">{hero.competition} · {when(hero.kickoff)} · {hero.stadium.name}</p>
          <Link href={`/matches/${hero.id}`} className="btn" style={{ display: 'inline-block', marginTop: 16 }}>
            Chipta xarid qilish
          </Link>
        </section>
      ) : null}

      <div className="tabs">
        <Link className={`tab ${!comp ? 'on' : ''}`} href="/">Barcha o‘yinlar</Link>
        <Link className={`tab ${comp === 'Superliga' ? 'on' : ''}`} href="/?comp=Superliga">Superliga</Link>
        <Link className={`tab ${comp === 'Kubok' ? 'on' : ''}`} href="/?comp=Kubok">Kubok</Link>
      </div>

      <div className="grid-matches">
        {matches.map((match) => {
          const left = match.seats.filter((seat) => seat.status === 'AVAILABLE').length;
          return (
            <article key={match.id} className="card">
              <div className="row">
                <span className="crest" style={{ background: match.homeColor }}>{match.homeShort}</span>
                <span className="muted">vs</span>
                <span className="crest" style={{ background: match.awayColor }}>{match.awayShort}</span>
              </div>
              <p style={{ margin: '14px 0 4px', fontWeight: 700 }}>{match.homeTeam} — {match.awayTeam}</p>
              <p className="muted">{when(match.kickoff)}</p>
              <p className="muted">{match.stadium.name}, {match.stadium.city}</p>
              <p style={{ color: '#3dde84', fontSize: 13 }}>{left} ta chipta qoldi</p>
              <div className="row" style={{ marginTop: 12 }}>
                <span className="muted">Narx joy tanlanganda</span>
                <Link href={`/matches/${match.id}`} className="btn small">Joy tanlash</Link>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
