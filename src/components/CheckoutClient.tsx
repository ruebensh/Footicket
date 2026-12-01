'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { som } from '@/lib/format';

export function CheckoutClient({
  orderId,
  total,
  expiresAt,
  extendUsed,
}: {
  orderId: string;
  total: number;
  expiresAt: string;
  extendUsed: boolean;
}) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [used, setUsed] = useState(extendUsed);
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const left = new Date(expiresAt).getTime() - now;
  const seconds = Math.max(0, Math.ceil(left / 1000));
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  useEffect(() => {
    if (!used && left > 0 && left <= 90_000) setAsk(true);
  }, [left, used]);

  async function extend() {
    setBusy(true);
    const response = await fetch(`/api/orders/${orderId}/extend`, { method: 'POST' });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error || 'Uzaytirilmadi');
      return;
    }
    setUsed(true);
    setAsk(false);
    router.refresh();
  }

  async function pay() {
    setBusy(true);
    const response = await fetch(`/api/orders/${orderId}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method: 'CARD' }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error || 'To‘lov o‘tmadi');
      return;
    }
    router.refresh();
  }

  return (
    <div className="card">
      <p className="muted">Joylar siz uchun band</p>
      <p style={{ fontSize: 42, margin: '8px 0', fontVariantNumeric: 'tabular-nums' }}>{mm}:{ss}</p>
      <p>Jami: <strong>{som(total)}</strong></p>
      <p className="muted">Demo to‘lov: haqiqiy Click yoki Payme ulanmagan. Tasdiqlash chiptani darhol ochadi.</p>
      <button className="btn" type="button" disabled={busy || seconds === 0} onClick={pay}>To‘lovni tasdiqlash</button>
      {seconds === 0 ? <p style={{ color: '#fda4af' }}>Vaqt tugadi. Joylar qayta ochiladi.</p> : null}
      {error ? <p style={{ color: '#fda4af' }}>{error}</p> : null}

      {ask && !used ? (
        <div className="card" style={{ marginTop: 12, background: '#10233f' }}>
          <strong>To‘lovni yakunlash uchun yana +5 daqiqa qo‘shilsinmi?</strong>
          <p className="muted">Bu imkoniyat faqat bir marta beriladi.</p>
          <div className="row">
            <button className="btn small" type="button" onClick={extend} disabled={busy}>Ha, +5 daqiqa</button>
            <button className="btn ghost small" type="button" onClick={() => setAsk(false)}>Yo‘q</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
