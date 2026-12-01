import { useAuth } from '../context/AuthContext.tsx';
import { roleLabel } from '../lib/utils.ts';

interface ClubDashboardPageProps {
  onNavigate: (route: string) => void;
}

export function ClubDashboardPage({ onNavigate }: ClubDashboardPageProps) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-ft-green-dark text-white">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <span className="font-bold text-lg">Footicket · Klub paneli</span>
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
      <main className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-extrabold text-gray-900 mb-6">Klub boshqaruvi</h1>
        <div className="grid gap-4 sm:grid-cols-3 mb-8">
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="text-xs text-gray-500 mb-1">Klub o'yinlari</div>
            <div className="text-2xl font-extrabold text-gray-900">—</div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="text-xs text-gray-500 mb-1">Sotilgan chiptalar</div>
            <div className="text-2xl font-extrabold text-gray-900">—</div>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="text-xs text-gray-500 mb-1">Kirim</div>
            <div className="text-2xl font-extrabold text-gray-900">—</div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6">
          <p className="text-sm text-gray-500">O'yinlar va sektor narxlarini boshqarish funksiyalari keyingi bosqichda qo'shiladi.</p>
        </div>
      </main>
    </div>
  );
}
