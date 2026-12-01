'use client';

import { useState } from 'react';

type Result = { ok: boolean; message: string; detail?: string };

export function GateScanner() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  async function scan(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const response = await fetch('/api/gate/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const data = await response.json();
    setBusy(false);
    setResult(data);
    if (data.ok) setCode('');
  }

  return (
    <form onSubmit={scan} className="card" style={{ display: 'grid', gap: 12, maxWidth: 520 }}>
      <h1 style={{ margin: 0 }}>Kirish nazorati</h1>
      <p className="muted">Chipta kodini kiriting. Birinchi marta ochiladi, ikkinchi marta rad etiladi.</p>
      <input className="field" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="FT-XXXXXX" />
      <button className="btn" disabled={busy || code.trim().length < 4} type="submit">{busy ? 'Tekshirilmoqda…' : 'Tekshirish'}</button>
      {result ? (
        <div className="card" style={{ background: result.ok ? '#123024' : '#3f1220' }}>
          <strong>{result.message}</strong>
          {result.detail ? <p className="muted">{result.detail}</p> : null}
        </div>
      ) : null}
    </form>
  );
}
