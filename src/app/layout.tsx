import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { getSessionUser } from '@/lib/auth';
import './globals.css';

export const metadata: Metadata = {
  title: 'Footicket — futbol chiptalari',
  description: 'O‘zbekiston futbol o‘yinlariga chipta. Joy tanlash, kassa va kirish nazorati.',
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <html lang="uz">
      <body>
        <Header user={user} />
        <main className="shell" style={{ paddingBottom: 48 }}>{children}</main>
      </body>
    </html>
  );
}
