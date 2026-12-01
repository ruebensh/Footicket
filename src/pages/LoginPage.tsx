import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { ApiError } from '../lib/api.ts';

interface LoginPageProps {
  onNavigate: (route: string) => void;
}

export function LoginPage({ onNavigate }: LoginPageProps) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      onNavigate('/');
    } catch (err: any) {
      const msg = err instanceof ApiError ? err.message : 'Kirishda xatolik';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-gray-100 p-8 shadow-card">
        <h1 className="text-2xl font-extrabold text-gray-900 mb-1">Tizimga kirish</h1>
        <p className="text-sm text-gray-500 mb-6">Footicket akkauntingiz bilan kiring</p>

        {error && (
          <div className="bg-red-50 text-red-700 text-sm p-3 rounded-xl mb-4">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-ft-green focus:ring-2 focus:ring-ft-green/20 outline-none text-sm transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Parol</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-ft-green focus:ring-2 focus:ring-ft-green/20 outline-none text-sm transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-ft-green text-white font-bold text-sm hover:bg-ft-green-dark disabled:opacity-50 transition-colors"
          >
            {loading ? 'Kirilyapti...' : 'Kirish'}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-gray-50">
          <p className="text-xs text-gray-400 text-center">
            Demo: fan@footicket.uz / admin@footicket.uz (parol: footicket)
          </p>
        </div>
      </div>
    </div>
  );
}
