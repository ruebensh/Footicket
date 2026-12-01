import { redirect } from 'next/navigation';
import { GateScanner } from '@/components/GateScanner';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const allowed = new Set(['CONTROLLER', 'CLUB_ADMIN', 'SUPER_ADMIN', 'CASHIER']);

export default async function GatePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/gate');
  if (!allowed.has(user.role)) {
    return <div className="card" style={{ marginTop: 24 }}><h1>Ruxsat yo‘q</h1><p>Nazorat sahifasi xodimlar uchun.</p></div>;
  }
  return (
    <div style={{ marginTop: 28 }}>
      <GateScanner />
    </div>
  );
}
