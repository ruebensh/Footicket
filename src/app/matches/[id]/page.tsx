import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SeatPicker } from '@/components/SeatPicker';
import { getSessionUser, isStaff } from '@/lib/auth';
import { releaseExpired } from '@/lib/booking';
import { prisma } from '@/lib/db';
import { when } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await releaseExpired();
  const user = await getSessionUser();
  const match = await prisma.match.findUnique({
    where: { id },
    include: {
      stadium: true,
      prices: true,
      seats: { include: { seat: { include: { sector: true } } } },
    },
  });
  if (!match) notFound();

  const priceOf = new Map(match.prices.map((price) => [price.sectorId, price.price]));
  const sectorsMap = new Map<string, {
    id: string; code: string; name: string; side: string; kind: string; price: number;
    seats: { id: string; row: string; number: number; status: string; mine: boolean }[];
  }>();

  for (const row of match.seats) {
    const sector = row.seat.sector;
    if (!sectorsMap.has(sector.id)) {
      sectorsMap.set(sector.id, {
        id: sector.id,
        code: sector.code,
        name: sector.name,
        side: sector.side,
        kind: sector.kind,
        price: priceOf.get(sector.id) || 0,
        seats: [],
      });
    }
    sectorsMap.get(sector.id)!.seats.push({
      id: row.id,
      row: row.seat.rowLabel,
      number: row.seat.number,
      status: row.status,
      mine: Boolean(user && row.lockedById === user.id && row.status === 'LOCKED'),
    });
  }

  return (
    <div style={{ marginTop: 22 }}>
      <p className="muted"><Link href="/">O‘yinlar</Link> / {match.stadium.name}</p>
      <h1 style={{ marginBottom: 4 }}>{match.homeTeam} — {match.awayTeam}</h1>
      <p className="muted">{match.competition} · {when(match.kickoff)} · {match.stadium.name}</p>
      <div style={{ marginTop: 16 }}>
        <SeatPicker
          matchId={match.id}
          template={match.stadium.template}
          sectors={[...sectorsMap.values()]}
          staff={Boolean(user && isStaff(user.role))}
          signedIn={Boolean(user)}
        />
      </div>
    </div>
  );
}
