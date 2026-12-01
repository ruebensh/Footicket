import { useEffect, useState } from 'react';
import type { Match } from '../types/index.ts';
import { apiRequest } from '../lib/api.ts';
import { when, tashkentDay } from '../lib/utils.ts';

interface HomePageProps {
  onNavigate: (route: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await apiRequest<{ matches: Match[] }>('/api/matches');
        if (alive) setMatches(data.matches || []);
      } catch (e: any) {
        if (alive) setError(e?.message || "O'yinlarni yuklashda xatolik");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="rounded-3xl bg-gradient-to-br from-ft-pitch to-ft-green-dark text-white p-8 md:p-12 mb-8 shadow-card">
        <h1 className="text-3xl md:text-4xl font-extrabold mb-3">Futbol chiptalarining rasmiy savdosi</h1>
        <p className="text-white/80 max-w-xl text-sm md:text-base">
          O'yinlarni tanlang, o'rinni bron qiling va stadionda bemalol rohatlaning.
          Xavfsiz to'lov, instant chipta va QR-skaner bilan kirish.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            onClick={() => document.getElementById('matches-list')?.scrollIntoView({ behavior: 'smooth' })}
            className="px-6 py-3 bg-white text-ft-pitch font-bold rounded-full hover:bg-gray-100 transition-colors text-sm"
          >
            O'yinlarni ko'rish
          </button>
        </div>
      </div>

      <h2 id="matches-list" className="text-xl font-bold text-gray-900 mb-4">Yaqin o'yinlar</h2>

      {loading && (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 rounded-full border-2 border-ft-green border-t-transparent animate-spin" />
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 text-sm p-4 rounded-2xl">{error}</div>
      )}

      {!loading && !error && matches.length === 0 && (
        <div className="text-center py-16 text-gray-400 text-sm">Hozirda rejalashtirilgan o'yinlar yo'q.</div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {matches.map((m) => (
          <button
            key={m.id}
            onClick={() => onNavigate(`/matches/${m.id}`)}
            className="text-left bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-card-hover hover:border-ft-green/30 transition-all group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-ft-green-dark bg-ft-green/10 px-2.5 py-1 rounded-full">
                {tashkentDay(m.kickoff_at)}
              </span>
              <span className="text-xs text-gray-500">{when(m.kickoff_at).split(', ')[1]}</span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex-1 text-right">
                <div className="font-bold text-gray-900 text-sm md:text-base">{m.home_club?.short_name || 'Uy'}</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-gray-400 font-bold tracking-wider">VS</div>
              </div>
              <div className="flex-1">
                <div className="font-bold text-gray-900 text-sm md:text-base">{m.away_club?.short_name || 'Mehmon'}</div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-gray-50 flex items-center justify-between">
              <span className="text-xs text-gray-500">{m.stadium?.name}</span>
              <span className="text-sm font-extrabold text-ft-pitch group-hover:text-ft-green-dark transition-colors">
                Batafsil →
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
