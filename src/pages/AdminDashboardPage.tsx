import { useAuth } from '../context/AuthContext.tsx';
import { roleLabel } from '../lib/utils.ts';

interface DashboardProps {
  onNavigate: (route: string) => void;
  title: string;
  children: React.ReactNode;
}

function DashboardShell({ onNavigate, title, children }: DashboardProps) {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-ft-pitch text-white">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <span className="font-bold text-lg">Footicket · {title}</span>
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
      <main className="max-w-7xl mx-auto px-4 py-8">{children}</main>
    </div>
  );
}

interface AdminDashboardPageProps {
  onNavigate: (route: string) => void;
}

export function AdminDashboardPage({ onNavigate }: AdminDashboardPageProps) {
  const stats = [
    { label: "Jami o'yinlar", value: '—', hint: 'API tayyor emas' },
    { label: 'Sotilgan chiptalar', value: '—' },
    { label: 'Foydalanuvchilar', value: '—' },
    { label: 'Kirim', value: '—' },
  ];
  return (
    <DashboardShell onNavigate={onNavigate} title="Super Admin">
      <h1 className="text-2xl font-extrabold text-gray-900 mb-6">Boshqaruv paneli</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border border-gray-100 p-5">
            <div className="text-xs text-gray-500 mb-1">{s.label}</div>
            <div className="text-2xl font-extrabold text-gray-900">{s.value}</div>
            {s.hint && <div className="text-[11px] text-gray-400 mt-1">{s.hint}</div>}
          </div>
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 p-6">
        <h2 className="font-bold text-gray-900 mb-2">Tezkor harakatlar</h2>
        <p className="text-sm text-gray-500">Klub va stadionlarni boshqarish, o'yinlar yaratish, narxlarni belgilash — bu funksiyalar keyingi bosqichda qo'shiladi.</p>
      </div>
    </DashboardShell>
  );
}
