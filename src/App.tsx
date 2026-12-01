import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Header } from './components/Header.tsx';
import { Footer } from './components/Footer.tsx';
import {
  ADMIN_PANEL_PATH,
  CLUB_PANEL_PATH,
  CASHIER_PANEL_PATH,
  GATE_PANEL_PATH,
} from './lib/utils.ts';
import { HomePage } from './pages/HomePage.tsx';

const MatchDetailPage = lazy(() => import('./pages/MatchDetailPage.tsx').then((m) => ({ default: m.MatchDetailPage })));
const LoginPage = lazy(() => import('./pages/LoginPage.tsx').then((m) => ({ default: m.LoginPage })));
const TicketsPage = lazy(() => import('./pages/TicketsPage.tsx').then((m) => ({ default: m.TicketsPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.tsx').then((m) => ({ default: m.NotFoundPage })));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage.tsx').then((m) => ({ default: m.AdminDashboardPage })));
const ClubDashboardPage = lazy(() => import('./pages/ClubDashboardPage.tsx').then((m) => ({ default: m.ClubDashboardPage })));
const CashierDashboardPage = lazy(() => import('./pages/CashierDashboardPage.tsx').then((m) => ({ default: m.CashierDashboardPage })));
const GateScannerPage = lazy(() => import('./pages/GateScannerPage.tsx').then((m) => ({ default: m.GateScannerPage })));

// 404 chegarasi: FAQAT birinchi segment. server/hiddenPaths.tsdagi SPA_SEGMENTS
// bilan bir xil bo'lishi shart.
const KNOWN_SEGMENTS = new Set([
  '',
  'matches',
  'login',
  'tickets',
  'about',
  'contact',
  ADMIN_PANEL_PATH.split('/')[1],
  CLUB_PANEL_PATH.split('/')[1],
  CASHIER_PANEL_PATH.split('/')[1],
  GATE_PANEL_PATH.split('/')[1],
]);

const ADMIN_ROLES = ['SUPER_ADMIN'];
const CLUB_ROLES = ['SUPER_ADMIN', 'CLUB_ADMIN'];
const CASHIER_ROLES = ['SUPER_ADMIN', 'CLUB_ADMIN', 'CASHIER'];
const GATE_ROLES = ['SUPER_ADMIN', 'CLUB_ADMIN', 'CONTROLLER'];

function Spinner() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 rounded-full border-2 border-ft-green border-t-transparent animate-spin" />
    </div>
  );
}

function AccessDenied({ note }: { note: string }) {
  return (
    <div className="max-w-md mx-auto py-16 text-center">
      <h3 className="font-bold text-base text-gray-900">Ruxsat etilmagan</h3>
      <p className="text-xs text-gray-500 mt-1">{note}</p>
    </div>
  );
}

const AppContent: React.FC = () => {
  const { user } = useAuth();
  const [currentRoute, setCurrentRoute] = useState<string>(
    (window.location.pathname || '/') + (window.location.search || '')
  );

  useEffect(() => {
    const onPop = () => {
      setCurrentRoute((window.location.pathname || '/') + (window.location.search || ''));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (route: string) => {
    window.history.pushState({}, '', route);
    setCurrentRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const path = currentRoute.split('?')[0];
  const firstSeg = path.split('/')[1] || '';

  const renderRoute = () => {
    // Panel sahifalari (full-screen, header/footer yo'q)
    if (path === ADMIN_PANEL_PATH) {
      if (!user || !ADMIN_ROLES.includes(user.role)) {
        return <AccessDenied note="Bu sahifa faqat super admin uchun." />;
      }
      return <AdminDashboardPage onNavigate={navigate} />;
    }
    if (path === CLUB_PANEL_PATH) {
      if (!user || !CLUB_ROLES.includes(user.role)) {
        return <AccessDenied note="Bu sahifa faqat klub admini uchun." />;
      }
      return <ClubDashboardPage onNavigate={navigate} />;
    }
    if (path === CASHIER_PANEL_PATH) {
      if (!user || !CASHIER_ROLES.includes(user.role)) {
        return <AccessDenied note="Bu sahifa faqat kassir uchun." />;
      }
      return <CashierDashboardPage onNavigate={navigate} />;
    }
    if (path === GATE_PANEL_PATH) {
      if (!user || !GATE_ROLES.includes(user.role)) {
        return <AccessDenied note="Bu sahifa faqat nazoratchi uchun." />;
      }
      return <GateScannerPage onNavigate={navigate} />;
    }

    // Oddiy sahifalar — global header/footer bilan
    if (path.startsWith('/matches/')) {
      const matchId = path.replace('/matches/', '').split('/')[0];
      return <MatchDetailPage matchId={matchId} onNavigate={navigate} />;
    }
    if (path === '/login') {
      return <LoginPage onNavigate={navigate} />;
    }
    if (path === '/tickets') {
      return <TicketsPage onNavigate={navigate} />;
    }
    if (path === '/about') {
      return (
        <div className="max-w-3xl mx-auto px-4 py-12">
          <h1 className="text-3xl font-extrabold text-gray-900 mb-4">Footicket haqida</h1>
          <p className="text-gray-600 leading-relaxed">
            Footicket — O'zbekiston futbol chempionatlari va kubok o'yinlarining rasmiy
            chipta sotish platformasi. Biz xavfsiz onlayn to'lov, instant chipta va
            stadion darvozasidagi QR-skaner orqali tezkor kirishni ta'minlaymiz.
          </p>
        </div>
      );
    }
    if (path === '/contact') {
      return (
        <div className="max-w-3xl mx-auto px-4 py-12">
          <h1 className="text-3xl font-extrabold text-gray-900 mb-4">Bog'lanish</h1>
          <div className="space-y-2 text-gray-600">
            <p>Email: support@footicket.uz</p>
            <p>Telefon: +998 71 200 00 00</p>
            <p>Manzil: Toshkent, O'zbekiston</p>
          </div>
        </div>
      );
    }

    // Noma'lum segment → 404
    if (!KNOWN_SEGMENTS.has(firstSeg)) {
      return <NotFoundPage onNavigate={navigate} />;
    }

    // Default: bosh sahifa
    return <HomePage onNavigate={navigate} />;
  };

  // Panel sahifalari full-screen (o'z header'lari bor)
  const isPanel = [ADMIN_PANEL_PATH, CLUB_PANEL_PATH, CASHIER_PANEL_PATH, GATE_PANEL_PATH].includes(path);

  if (isPanel) {
    return (
      <Suspense fallback={<Spinner />}>
        <div key={path} className="apple-page-enter">
          {renderRoute()}
        </div>
      </Suspense>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-gray-50/50 font-sans text-gray-900">
      <Header onNavigate={navigate} currentRoute={currentRoute} />
      <main className="relative z-10 flex-1 min-w-0">
        <Suspense fallback={<Spinner />}>
          <div key={path} className="apple-page-enter flex-1 flex flex-col min-w-0 w-full">
            {renderRoute()}
          </div>
        </Suspense>
      </main>
      <Footer onNavigate={navigate} />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
