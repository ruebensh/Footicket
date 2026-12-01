import { useEffect, useState } from 'react';
import type { Ticket } from '../types/index.ts';
import { apiRequest } from '../lib/api.ts';
import { som, when } from '../lib/utils.ts';

interface TicketsPageProps {
  onNavigate: (route: string) => void;
}

export function TicketsPage({ onNavigate }: TicketsPageProps) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await apiRequest<{ tickets: Ticket[] }>('/api/tickets/me');
        if (alive) setTickets(data.tickets || []);
      } catch (e: any) {
        if (alive) setError(e?.message || 'Chiptalarni yuklashda xatolik');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-extrabold text-gray-900 mb-6">Mening chiptalarim</h1>

      {loading && (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 rounded-full border-2 border-ft-green border-t-transparent animate-spin" />
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 text-sm p-4 rounded-2xl">{error}</div>
      )}

      {!loading && !error && tickets.length === 0 && (
        <div className="text-center py-16">
          <div className="text-gray-400 text-sm mb-4">Hozircha sizda chiptalar yo'q.</div>
          <button
            onClick={() => onNavigate('/')}
            className="px-5 py-2.5 bg-ft-green text-white text-sm font-bold rounded-full hover:bg-ft-green-dark transition-colors"
          >
            O'yinlarni ko'rish
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {tickets.map((t) => (
          <div key={t.id} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-card overflow-hidden">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="font-bold text-gray-900 text-sm">
                  {t.match?.home_club?.short_name || 'Uy'} vs {t.match?.away_club?.short_name || 'Mehmon'}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">{when(t.match?.kickoff_at)}</div>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  t.status === 'ACTIVE'
                    ? 'bg-green-50 text-green-700'
                    : t.status === 'USED'
                    ? 'bg-gray-100 text-gray-500'
                    : 'bg-red-50 text-red-600'
                }`}
              >
                {t.status === 'ACTIVE' ? 'Faol' : t.status === 'USED' ? 'Ishlatilgan' : 'Bekor'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center mb-4">
              <div className="bg-gray-50 rounded-lg p-2">
                <div className="text-[10px] text-gray-400 uppercase">Sektor</div>
                <div className="text-sm font-bold text-gray-800">{t.sector_name}</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-2">
                <div className="text-[10px] text-gray-400 uppercase">Qator</div>
                <div className="text-sm font-bold text-gray-800">{t.row}</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-2">
                <div className="text-[10px] text-gray-400 uppercase">O'rin</div>
                <div className="text-sm font-bold text-gray-800">{t.seat_number}</div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-gray-400">{t.code}</span>
              <span className="text-sm font-extrabold text-ft-pitch">{som(t.price)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
