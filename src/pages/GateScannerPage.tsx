import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { roleLabel } from '../lib/utils.ts';
import { apiRequest } from '../lib/api.ts';

interface GateScannerPageProps {
  onNavigate: (route: string) => void;
}

export function GateScannerPage({ onNavigate }: GateScannerPageProps) {
  const { user, logout } = useAuth();
  const [code, setCode] = useState('');
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const scan = async () => {
    const c = code.trim();
    if (!c) return;
    setLoading(true);
    setResult(null);
    try {
      const data = await apiRequest<{ ok: boolean; message: string }>('/api/gate/scan', {
        method: 'POST',
        body: JSON.stringify({ code: c }),
      });
      setResult({ ok: data.ok, message: data.message });
    } catch (e: any) {
      setResult({ ok: false, message: e?.message || 'Skanerda xatolik' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-ft-pitch-light text-white">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center gap-4">
          <span className="font-bold text-lg">Footicket · Nazorat</span>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="opacity-80">{user?.full_name} ({roleLabel(user?.role)})</span>
            <button
              onClick={() => { void logout(); onNavigate('/'); }}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
            >
              Chiqish
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-extrabold text-gray-900 mb-6">Chipta skaneri</h1>

        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">Chipta kodi (FT-XXXXXX)</label>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void scan(); }}
              placeholder="FT-AB12CD"
              className="flex-1 px-4 py-3 rounded-xl border border-gray-200 focus:border-ft-green focus:ring-2 focus:ring-ft-green/20 outline-none text-sm font-mono uppercase"
            />
            <button
              onClick={() => void scan()}
              disabled={loading || !code.trim()}
              className="px-6 py-3 rounded-xl bg-ft-green text-white font-bold text-sm hover:bg-ft-green-dark disabled:opacity-50 transition-colors"
            >
              {loading ? 'Tekshirilmoqda...' : 'Tekshirish'}
            </button>
          </div>

          {result && (
            <div
              className={`mt-5 p-4 rounded-xl text-sm font-semibold ${
                result.ok ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {result.ok ? '✅ ' : '⛔ '}{result.message}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
