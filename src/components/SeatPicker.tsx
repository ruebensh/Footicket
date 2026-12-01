'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { som, MAX_TICKETS } from '@/lib/format';

type Seat = { id: string; row: string; number: number; status: string; mine: boolean };
type Sector = {
  id: string;
  code: string;
  name: string;
  side: string;
  kind: string;
  price: number;
  seats: Seat[];
};

const sideOrder = ['NORTH', 'WEST', 'EAST', 'SOUTH'];

export function SeatPicker({
  matchId,
  template,
  sectors,
  staff,
  signedIn,
}: {
  matchId: string;
  template: string;
  sectors: Sector[];
  staff: boolean;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [sectorId, setSectorId] = useState(sectors[0]?.id || '');
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [staffOk, setStaffOk] = useState(false);

  const sector = sectors.find((item) => item.id === sectorId) || sectors[0];
  const rows = useMemo(() => {
    const map = new Map<string, Seat[]>();
    for (const seat of sector?.seats || []) {
      const list = map.get(seat.row) || [];
      list.push(seat);
      map.set(seat.row, list);
    }
    return [...map.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [sector]);

  const total = (sector?.price || 0) * picked.length;
  const bySide = Object.fromEntries(sectors.map((item) => [item.side, item]));

  function toggle(seat: Seat) {
    if (seat.status !== 'AVAILABLE' && !seat.mine) return;
    setPicked((current) => {
      if (current.includes(seat.id)) return current.filter((id) => id !== seat.id);
      if (current.length >= MAX_TICKETS) return current;
      return [...current, seat.id];
    });
  }

  async function checkout() {
    setError('');
    if (!signedIn) {
      router.push(`/login?next=/matches/${matchId}`);
      return;
    }
    if (staff && !staffOk) {
      setStaffOk(true);
      return;
    }
    setPending(true);
    const response = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId, seatIds: picked }),
    });
    const data = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(data.error || 'Joy band qilinmadi');
      return;
    }
    router.push(`/checkout/${data.orderId}`);
  }

  function Stand({ side }: { side: string }) {
    const item = bySide[side];
    if (!item) return <div />;
    const free = item.seats.filter((seat) => seat.status === 'AVAILABLE').length;
    return (
      <button type="button" className={`stand ${item.id === sector?.id ? 'on' : ''}`} onClick={() => { setSectorId(item.id); setPicked([]); }}>
        <strong>{item.name}</strong>
        <small>{item.kind === 'FAN_ZONE' ? 'Tik turish' : item.kind === 'VIP_SEATS' ? 'VIP' : 'Oddiy'} · {free} bo‘sh</small>
        <small>{som(item.price)}</small>
      </button>
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(280px, 0.9fr)', gap: 16 }}>
      <div className="stadium">
        <p className="muted" style={{ margin: 0 }}>{template === 'OVAL' ? 'Oval stadion andazasi' : 'To‘rtburchak stadion andazasi'}</p>
        <Stand side="NORTH" />
        <div className="mid">
          <Stand side="WEST" />
          <div className="pitch" />
          <Stand side="EAST" />
        </div>
        <Stand side="SOUTH" />
        <p className="muted" style={{ display: 'none' }}>{sideOrder.join(',')}</p>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{sector?.name}</h2>
        <p className="muted">{som(sector?.price || 0)} · tanlangan {picked.length}/{MAX_TICKETS}</p>
        <div className="legend" style={{ marginBottom: 10 }}>
          <span><i className="sw" style={{ background: '#3dde84' }} /> Bo‘sh</span>
          <span><i className="sw" style={{ background: '#38bdf8' }} /> Sizniki</span>
          <span><i className="sw" style={{ background: '#334155' }} /> Band</span>
        </div>
        <div className="seats">
          {rows.map(([row, seats]) => (
            <div key={row} className="seat-row">
              <span className="muted" style={{ width: 18 }}>{row}</span>
              {seats.sort((a, b) => a.number - b.number).map((seat) => {
                const selected = picked.includes(seat.id);
                const cls = selected ? 'mine' : seat.status === 'AVAILABLE' ? '' : 'sold';
                return (
                  <button key={seat.id} type="button" className={`seat ${cls}`} onClick={() => toggle(seat)} disabled={seat.status !== 'AVAILABLE' && !selected}>
                    {seat.number}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <strong>{som(total)}</strong>
          <button className="btn" type="button" disabled={picked.length === 0 || pending} onClick={checkout}>
            {pending ? 'Band qilinmoqda…' : '10 daqiqaga band qilish'}
          </button>
        </div>
        {staff && staffOk ? (
          <p className="muted">Siz tizimda xodimsiz va o‘yinga bepul kirish imkoningiz bo‘lishi mumkin. Oila yoki do‘stlar uchun olayotgan bo‘lsangiz, tugmani yana bosing.</p>
        ) : null}
        {error ? <p style={{ color: '#fda4af' }}>{error}</p> : null}
      </div>
      <style>{`@media (max-width: 860px){ .shell main, main > div[style]{ } }`}</style>
    </div>
  );
}
