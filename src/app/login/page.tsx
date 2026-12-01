'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

const demos = [
  ['admin@footicket.uz', 'Admin'],
  ['cashier@footicket.uz', 'Kassir'],
  ['gate@footicket.uz', 'Nazoratchi'],
  ['fan@footicket.uz', 'Muxlis'],
];

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('fan@footicket.uz');
  const [password, setPassword] = useState('footicket');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(data.error || 'Kirib bo‘lmadi');
      return;
    }
    router.push(params.get('next') || '/');
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="card" style={{ margin: '32px auto', maxWidth: 440, display: 'grid', gap: 12 }}>
      <h1 style={{ margin: 0 }}>Kirish</h1>
      <p className="muted">Demo parol hammada: footicket</p>
      <label className="lbl">Email
        <input className="field" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
      </label>
      <label className="lbl">Parol
        <input className="field" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
      </label>
      {error ? <p style={{ color: '#fda4af', margin: 0 }}>{error}</p> : null}
      <button className="btn" disabled={busy} type="submit">{busy ? 'Tekshirilmoqda…' : 'Kirish'}</button>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {demos.map(([value, label]) => (
          <button key={value} type="button" className="btn ghost small" onClick={() => setEmail(value)}>{label}</button>
        ))}
      </div>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
