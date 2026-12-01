import { useEffect, useState } from 'react';
import type { Match, Sector, SectorPrice } from '../types/index.ts';
import { apiRequest } from '../lib/api.ts';
import { som, when, tashkentDay } from '../lib/utils.ts';

interface MatchDetailPageProps {
  matchId: string;
  onNavigate: (route: string) => void;
}

export function MatchDetailPage({ matchId, onNavigate }: MatchDetailPageProps) {
  const [match, setMatch] = useState<Match | null>(null);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [prices, setPrices] = useState<SectorPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await apiRequest<{ match: Match; sectors: Sector[]; prices: SectorPrice[] }>(`/api/matches/${matchId}`);
        if (alive) {
          setMatch(data.match);
          setSectors(data.sectors || []);
          setPrices(data.prices || []);
        }
      } catch (e: any) {
        if (alive) setError(e?.message || "O'yinni yuklashda xatolik");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [matchId]);

  const priceFor = (sectorId: string) => prices.find((p) => p.sector_id === sectorId)?.price;

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <div className="w-8 h-8 rounded-full border-2 border-ft-green border-t-transparent animate-spin" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="bg-red-50 text-red-700 text-sm p-4 rounded-2xl">{error || "O'yin topilmadi."}</div>
        <button onClick={() => onNavigate('/')} className="mt-4 text-ft-green-dark text-sm font-semibold">← Barcha o'yinlar</button>
      </div>
    );
  }

  const activeSectors = sectors.filter((s) => s.status === 'ACTIVE' || s.status === 'AWAY_FANS');

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <button onClick={() => onNavigate('/')} className="text-ft-green-dark text-sm font-semibold mb-6">← Barcha o'yinlar</button>

      {/* Match header */}
      <div className="rounded-3xl bg-gradient-to-br from-ft-pitch to-ft-green-dark text-white p-6 md:p-8 mb-8 shadow-card">
        <div className="flex items-center justify-between text-xs text-white/70 mb-6">
          <span>{tashkentDay(match.kickoff_at)}</span>
          <span>{when(match.kickoff_at).split(', ')[1]}</span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <div className="flex-1 text-center">
            <div className="text-2xl md:text-3xl font-extrabold">{match.home_club?.name || 'Uy'}</div>
          </div>
          <div className="text-3xl md:text-5xl font-black text-white/40">VS</div>
          <div className="flex-1 text-center">
            <div className="text-2xl md:text-3xl font-extrabold">{match.away_club?.name || 'Mehmon'}</div>
          </div>
        </div>
        <div className="mt-6 text-center text-white/80 text-sm">
          {match.stadium?.name} · {match.stadium?.city}
        </div>
      </div>

      {/* Sectors */}
      <h2 className="text-lg font-bold text-gray-900 mb-4">Sektorlar va narxlar</h2>

      {activeSectors.length === 0 && (
        <div className="text-center py-12 text-gray-400 text-sm">Bu o'yin uchun sektorlar hozircha faol emas.</div>
      )}

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {activeSectors.map((s) => {
          const price = priceFor(s.id);
          const zoneLabel: Record<string, string> = {
            STANDARD: 'Oddiy',
            VIP_SEATS: 'VIP',
            VIP_SKYBOX: 'Skybox',
            FAN_ZONE: 'Fan zonasi',
          };
          return (
            <div key={s.id} className="bg-white rounded-2xl border border-gray-100 p-4 hover:shadow-card transition-shadow">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <div className="font-bold text-gray-900">{s.name}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{zoneLabel[s.zone] || s.zone}</div>
                </div>
                {s.status === 'AWAY_FANS' && (
                  <span className="text-[10px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full">Mehmon</span>
                )}
              </div>
              <div className="text-xs text-gray-500 mb-3">
                {s.row_count} qator × {s.seats_per_row} o'rin
              </div>
              <div className="flex items-center justify-between">
                <span className="text-lg font-extrabold text-ft-pitch">{price ? som(price) : '—'}</span>
                <button
                  onClick={() => onNavigate(`/matches/${matchId}/seats?sector=${s.id}`)}
                  disabled={!price}
                  className="px-4 py-2 text-xs font-bold rounded-full bg-ft-green text-white hover:bg-ft-green-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  O'rin tanlash
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
