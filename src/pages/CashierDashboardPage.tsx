import { useAuth } from '../context/AuthContext.tsx';
import { roleLabel } from '../lib/utils.ts';

interface CashierDashboardPageProps {
  onNavigate: (route: string) => void;
}

export function CashierDashboardPage({ onNavigate }: CashierDashboardPageProps) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-ft-gold-dark text-white">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <span className="font-bold text-lg">Footicket · Kassa</span>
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
      <main className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-extrabold text-gray-900 mb-6">Kassa ish stoli</h1>
        <div className="bg-white rounded-2xl border border-gray-100 p-6 text-center">
          <div className="text-5xl mb-4">🎟️</div>
          <h2 className="font-bold text-gray-900 mb-2">Offline chipta sotish</h2>
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            O'yinni tanlang, sektor va o'rinni belgilang, naqd yoki karta orqali to'lov qabul qiling.
            Chipta printer orqali bosib chiqariladi.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 text-xs font-semibold rounded-full">
            Tez orada foydalanishga tayyor
          </div>
        </div>
      </main>
    </div>
  );
}
