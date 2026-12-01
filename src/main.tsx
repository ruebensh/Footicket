import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// DEV ONLY: backend o'zgarganda tsx watch serverni restart qiladi — sahifa
// /api/health'dagi boot ID o'zgarishini sezib O'ZI reload bo'ladi.
if (import.meta.env.DEV) {
  let lastBoot: string | null = null;
  setInterval(async () => {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const data = await res.json();
      if (!data?.boot) return;
      if (lastBoot !== null && data.boot !== lastBoot) {
        window.location.reload();
        return;
      }
      lastBoot = data.boot;
    } catch {
      /* server restart payti — keyingi tekshiruvga kutamiz */
    }
  }, 1500);
}

const rootEl = document.getElementById('root')!;
rootEl.replaceChildren();
createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
