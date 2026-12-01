import Link from 'next/link';
import type { SessionUser } from '@/lib/auth';

const links = [
  { href: '/', label: 'O‘yinlar' },
  { href: '/clubs', label: 'Klublar' },
  { href: '/stadiums', label: 'Stadionlar' },
  { href: '/cashier', label: 'Kassalar' },
];

export function Header({ user }: { user: SessionUser | null }) {
  return (
    <header className="shell nav">
      <Link href="/" className="brand">
        <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#123024" stroke="#3dde84" />
          <circle cx="16" cy="16" r="6" fill="none" stroke="#e8eefc" strokeWidth="1.4" />
          <path d="M16 4v6M16 22v6M4 16h6M22 16h6M7.5 7.5l4 4M20.5 20.5l4 4M24.5 7.5l-4 4M11.5 20.5l-4 4" stroke="#e8eefc" strokeWidth="1.2" />
        </svg>
        <span>Foo<b>ticket</b></span>
      </Link>
      <nav className="nav-links">
        {links.map((link) => (
          <Link key={link.href} href={link.href}>{link.label}</Link>
        ))}
        {user?.role === 'CONTROLLER' || user?.role === 'SUPER_ADMIN' || user?.role === 'CLUB_ADMIN' ? (
          <Link href="/gate">Nazorat</Link>
        ) : null}
        {user?.role === 'SUPER_ADMIN' || user?.role === 'CLUB_ADMIN' ? (
          <Link href="/admin">Admin</Link>
        ) : null}
      </nav>
      <div className="nav-spacer">
        {user ? (
          <>
            <Link href="/tickets" className="btn ghost small">{user.name}</Link>
            <form action="/api/auth/logout" method="post">
              <button className="btn ghost small" type="submit">Chiqish</button>
            </form>
          </>
        ) : (
          <Link href="/login" className="btn small">Kirish</Link>
        )}
      </div>
    </header>
  );
}
