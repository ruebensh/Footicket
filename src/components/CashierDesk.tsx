'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { som } from '@/lib/format';

type Sector = { id: string; name: string; price: number; available: number };
type Match = { id: string; title: string; sectors: Sector[] };

export function CashierDesk({
  open,
  matches,
}: {
  open: boolean;
  matches: Match[];
}) {
  const router = useRouter();
  const [matchId, setMatchId] = useState(matches[0]?.id || '');
  const match = matches.find((item) => item.id === matchId) || matches[0];
  const [sectorId, setSectorId] = useState(match?.sectors[0]?.id || '');
  const [qty, setQty] = useState(2);
  const [method, setMethod] = useState<'CASH' | 'CARD'>('CASH');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sector = match?.sectors.find((item) => item.id === sectorId) || match?.sectors[0];

  async function shift(action: 'open' | 'close') {
    setBusy(true);
    await fetch('/api/cashier/shift', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    setBusy(false);
    router.refresh();
  }

  async function sell() {
    setBusy(true);
    setError('');
    const response = await fetch('/api/cashier/sell', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId, sectorId: sector?.id, qty, method }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error || 'Sotilmadi');
      return;
    }
    router.refresh();
  }

  if (!open) {
    return (
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Smena yopiq</h2>
        <p className="muted">Sotuvdan oldin smenani oching. Naqd va karta alohida hisoblanadi.</p>
        <button className="btn" type="button" disabled={busy} onClick={() => shift('open')}>Smenani ochish</button>
      </div>
    );
  }

  return (
    <div className="card" style={{ display: 'grid', gap: 12 }}>
      <div className="row">
        <h2 style={{ margin: 0 }}>Tezkor sotuv</h2>
        <button className="btn ghost small" type="button" disabled={busy} onClick={() => shift('close')}>Smenani yopish</button>
      </div>
      <label className="lbl">O‘yin
        <select className="field" value={matchId} onChange={(event) => {
          setMatchId(event.target.value);
          const next = matches.find((item) => item.id === event.target.value);
          setSectorId(next?.sectors[0]?.id || '');
        }}>
          {matches.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <label className="lbl">Sektor
        <select className="field" value={sector?.id || ''} onChange={(event) => setSectorId(event.target.value)}>
          {match?.sectors.map((item) => (
            <option key={item.id} value={item.id}>{item.name} · {som(item.price)} · {item.available} bo‘sh</option>
          ))}
        </select>
      </label>
      <label className="lbl">Yonma-yon joylar
        <input className="field" type="number" min={1} max={6} value={qty} onChange={(event) => setQty(Number(event.target.value))} />
      </label>
      <div className="row">
        <button type="button" className={`tab ${method === 'CASH' ? 'on' : ''}`} onClick={() => setMethod('CASH')}>Naqd</button>
        <button type="button" className={`tab ${method === 'CARD' ? 'on' : ''}`} onClick={() => setMethod('CARD')}>Karta</button>
        <strong style={{ marginLeft: 'auto' }}>{som((sector?.price || 0) * qty)}</strong>
      </div>
      {error ? <p style={{ color: '#fda4af', margin: 0 }}>{error}</p> : null}
      <button className="btn" type="button" disabled={busy} onClick={sell}>Sotish va chipta berish</button>
    </div>
  );
}
