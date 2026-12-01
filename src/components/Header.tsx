import { useAuth } from '../context/AuthContext.tsx';
import { panelPathForRole, roleLabel } from '../lib/utils.ts';

interface HeaderProps {
  onNavigate: (route: string) => void;
  currentRoute: string;
}

export function Header({ onNavigate, currentRoute }: HeaderProps) {
  const { user, logout } = useAuth();
  const panelPath = user ? panelPathForRole(user.role) : null;

  const isActive = (seg: string) => {
    const s = currentRoute.split('?')[0];
    return s === seg || s.startsWith(seg + '/');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-gray-100 shadow-xs">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-4">
        <button
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2 font-bold text-lg text-ft-pitch hover:opacity-80 transition-opacity"
        >
          <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="16" cy="16" r="15" fill="#064e3b" />
            <circle cx="16" cy="16" r="6" fill="none" stroke="#ffffff" strokeWidth="1.4" />
            <path d="M16 4v6M16 22v6M4 16h6M22 16h6M7.5 7.5l4 4M20.5 20.5l4 4M24.5 7.5l-4 4M11.5 20.5l-4 4" stroke="#ffffff" strokeWidth="1.2" />
          </svg>
          <span>Foo<span className="text-ft-green">ticket</span></span>
        </button>

        <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-gray-600">
          <button
            onClick={() => onNavigate('/')}
            className={`px-3 py-2 rounded-lg hover:bg-gray-50 ${isActive('/matches') || currentRoute === '/' ? 'text-ft-green-dark' : ''}`}
          >
            O'yinlar
          </button>
          <button
            onClick={() => onNavigate('/tickets')}
            className={`px-3 py-2 rounded-lg hover:bg-gray-50 ${isActive('/tickets') ? 'text-ft-green-dark' : ''}`}
          >
            Mening chiptalarim
          </button>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              {panelPath && (
                <button
                  onClick={() => onNavigate(panelPath)}
                  className="hidden sm:inline-flex px-3 py-2 text-xs font-bold rounded-lg bg-ft-pitch text-white hover:bg-ft-pitch-light transition-colors"
                >
                  {roleLabel(user.role)} paneli
                </button>
              )}
              <div className="text-right hidden sm:block">
                <div className="text-xs font-bold text-gray-800 leading-tight">{user.full_name}</div>
                <div className="text-[11px] text-gray-500">{roleLabel(user.role)}</div>
              </div>
              <button
                onClick={() => { void logout(); onNavigate('/'); }}
                className="px-3 py-2 text-xs font-semibold text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                Chiqish
              </button>
            </>
          ) : (
            <button
              onClick={() => onNavigate('/login')}
              className="px-4 py-2 text-sm font-bold rounded-lg bg-ft-green text-white hover:bg-ft-green-dark transition-colors"
            >
              Kirish
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
