import 'dotenv/config';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { pool } from './database.ts';
import { initDatabase } from './init.ts';

const uid = (prefix: string) => `${prefix}_${crypto.randomBytes(8).toString('hex')}`;

// ─── Demo klublari ─────────────────────────────────────────────────────────
const clubs = [
  { id: 'clb_paxtakor', name: 'Paxtakor', short: 'PAX', city: 'Toshkent', color: '#1d4ed8' },
  { id: 'clb_nasaf', name: 'Nasaf', short: 'NAS', city: 'Qarshi', color: '#ca8a04' },
  { id: 'clb_bunyodkor', name: 'Bunyodkor', short: 'BUN', city: 'Toshkent', color: '#2563eb' },
  { id: 'clb_navbahor', name: 'Navbahor', short: 'NAV', city: 'Namangan', color: '#7c3aed' },
  { id: 'clb_agmk', name: 'AGMK', short: 'AGM', city: 'Olmaliq', color: '#b45309' },
  { id: 'clb_neftchi', name: 'Neftchi', short: 'NEF', city: "Farg'ona", color: '#047857' },
  { id: 'clb_andijon', name: 'Andijon', short: 'AND', city: 'Andijon', color: '#be123c' },
  { id: 'clb_qizilqum', name: 'Qizilqum', short: 'QIZ', city: 'Navoiy', color: '#c2410c' },
];

// ─── Sektor andozalari (PROJECT_PLAN.md 4-bo'lim) ──────────────────────────
type SectorSpec = {
  code: string;
  name: string;
  side: 'EAST' | 'WEST' | 'NORTH' | 'SOUTH';
  tier: number;
  kind: 'STANDARD' | 'VIP_SEATS' | 'VIP_SKYBOX' | 'FAN_ZONE';
  status: 'ACTIVE' | 'UNDER_MAINTENANCE' | 'CLOSED' | 'RESERVED' | 'AWAY_FANS';
  rows: number;
  seatsPerRow: number;
  price: number;
};

const rectSectors: SectorSpec[] = [
  { code: 'E', name: 'Sharq tribuna', side: 'EAST', tier: 1, kind: 'STANDARD', status: 'ACTIVE', rows: 5, seatsPerRow: 8, price: 50000 },
  { code: 'W', name: "G'arb tribuna", side: 'WEST', tier: 1, kind: 'STANDARD', status: 'ACTIVE', rows: 5, seatsPerRow: 8, price: 40000 },
  { code: 'N', name: 'Shimol VIP', side: 'NORTH', tier: 1, kind: 'VIP_SEATS', status: 'ACTIVE', rows: 3, seatsPerRow: 6, price: 150000 },
  { code: 'S', name: 'Janub fan-zona', side: 'SOUTH', tier: 1, kind: 'FAN_ZONE', status: 'ACTIVE', rows: 2, seatsPerRow: 8, price: 25000 },
  { code: 'A', name: 'Mehmon muxlislar sektori', side: 'SOUTH', tier: 2, kind: 'STANDARD', status: 'AWAY_FANS', rows: 3, seatsPerRow: 8, price: 30000 },
  { code: 'SB', name: 'Biznes kabina (Skybox)', side: 'WEST', tier: 3, kind: 'VIP_SKYBOX', status: 'RESERVED', rows: 2, seatsPerRow: 8, price: 450000 },
];

const ovalSectors: SectorSpec[] = [
  { code: 'E', name: 'Sharq tribuna', side: 'EAST', tier: 1, kind: 'STANDARD', status: 'ACTIVE', rows: 5, seatsPerRow: 8, price: 60000 },
  { code: 'W', name: "G'arb tribuna", side: 'WEST', tier: 1, kind: 'STANDARD', status: 'ACTIVE', rows: 5, seatsPerRow: 8, price: 45000 },
  { code: 'N', name: 'Markaziy VIP', side: 'NORTH', tier: 1, kind: 'VIP_SEATS', status: 'ACTIVE', rows: 3, seatsPerRow: 6, price: 180000 },
  { code: 'S', name: 'Janub fan-zona', side: 'SOUTH', tier: 1, kind: 'FAN_ZONE', status: 'ACTIVE', rows: 2, seatsPerRow: 8, price: 30000 },
  { code: 'M', name: "Ta'mirdagi tribuna", side: 'NORTH', tier: 2, kind: 'STANDARD', status: 'UNDER_MAINTENANCE', rows: 4, seatsPerRow: 8, price: 40000 },
];

// ─── Yordamchilar ──────────────────────────────────────────────────────────
function atHour(daysFromNow: number, hour: number, minute: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function wipe() {
  const tables = [
    'tickets', 'match_seats', 'orders', 'shifts', 'sector_prices',
    'seats', 'sectors', 'matches', 'stadiums', 'clubs',
    'audit_logs', 'email_verification_codes', 'users',
  ];
  for (const t of tables) {
    await pool.query(`DELETE FROM ${t}`);
  }
}

async function buildStadium(
  id: string,
  name: string,
  city: string,
  template: 'RECT' | 'OVAL',
  clubId: string | null,
  specs: SectorSpec[],
) {
  await pool.query(
    `INSERT INTO stadiums (id, club_id, name, city, country, template)
     VALUES ($1,$2,$3,$4,'UZ',$5)`,
    [id, clubId, name, city, template],
  );

  const result: { sectorId: string; status: string; price: number }[] = [];
  let stadiumCapacity = 0;
  let order = 0;

  for (const spec of specs) {
    const sectorId = uid('sec');
    const capacity = spec.rows * spec.seatsPerRow;
    stadiumCapacity += capacity;
    await pool.query(
      `INSERT INTO sectors
         (id, stadium_id, code, name, side, tier, kind, status, rows, seats_per_row, capacity, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [sectorId, id, spec.code, spec.name, spec.side, spec.tier, spec.kind, spec.status,
       spec.rows, spec.seatsPerRow, capacity, order++],
    );

    const seatValues: string[] = [];
    const seatParams: any[] = [];
    let p = 1;
    for (let r = 1; r <= spec.rows; r++) {
      for (let n = 1; n <= spec.seatsPerRow; n++) {
        const seatId = uid('st');
        seatValues.push(`($${p++},$${p++},$${p++},$${p++},$${p++})`);
        seatParams.push(seatId, sectorId, String(r), n, spec.kind === 'FAN_ZONE' ? 'STANDING' : 'SEAT');
      }
    }
    if (seatValues.length) {
      await pool.query(
        `INSERT INTO seats (id, sector_id, row_label, number, kind) VALUES ${seatValues.join(',')}`,
        seatParams,
      );
    }

    result.push({ sectorId, status: spec.status, price: spec.price });
  }

  await pool.query('UPDATE stadiums SET capacity = $1 WHERE id = $2', [stadiumCapacity, id]);
  return result;
}

export async function seedDemoData({ reset }: { reset: boolean }) {
  if (reset) {
    console.log('🧹 Mavjud demo ma\'lumotlar tozalanmoqda...');
    await wipe();
  } else {
    const existing = await pool.query('SELECT 1 FROM clubs LIMIT 1');
    if ((existing.rowCount ?? 0) > 0) {
      console.log('ℹ️  Demo ma\'lumotlar allaqachon mavjud — seed o\'tkazib yuborildi.');
      return;
    }
  }

  const passwordHash = await bcrypt.hash('footicket', 10);

  // ── Foydalanuvchilar (barchasiga parol: footicket) ──
  const users: { id: string; name: string; email: string; role: string; phone?: string }[] = [
    { id: 'usr_super', name: 'Platforma rahbari', email: 'admin@footicket.uz', role: 'SUPER_ADMIN' },
    { id: 'usr_club', name: 'Klub menejeri', email: 'club@footicket.uz', role: 'CLUB_ADMIN' },
    { id: 'usr_cashier', name: 'Stadion kassiri', email: 'cashier@footicket.uz', role: 'CASHIER' },
    { id: 'usr_gate', name: 'Nazoratchi', email: 'gate@footicket.uz', role: 'CONTROLLER' },
    { id: 'usr_fan', name: 'Muxlis', email: 'fan@footicket.uz', role: 'FAN', phone: '+998901112233' },
  ];
  for (const u of users) {
    await pool.query(
      `INSERT INTO users (id, name, email, phone, password_hash, role)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
      [u.id, u.name, u.email, u.phone ?? null, passwordHash, u.role],
    );
  }

  // ── Klublar ──
  for (const c of clubs) {
    await pool.query(
      `INSERT INTO clubs (id, name, short_name, city, color, country)
       VALUES ($1,$2,$3,$4,$5,'UZ') ON CONFLICT (id) DO NOTHING`,
      [c.id, c.name, c.short, c.city, c.color],
    );
  }

  // ── Stadionlar + sektorlar + o'rindiqlar ──
  const paxtakor = await buildStadium(
    'std_paxtakor', 'Paxtakor stadioni', 'Toshkent', 'OVAL', 'clb_paxtakor', ovalSectors,
  );
  const bunyodkor = await buildStadium(
    'std_bunyodkor', 'Bunyodkor stadioni', 'Toshkent', 'RECT', 'clb_bunyodkor', rectSectors,
  );

  // ── O'yinlar ──
  const fixtures = [
    { stadiumId: 'std_paxtakor', sectors: paxtakor, home: 'clb_paxtakor', away: 'clb_nasaf', comp: 'Superliga', kickoff: atHour(2, 19, 30) },
    { stadiumId: 'std_bunyodkor', sectors: bunyodkor, home: 'clb_bunyodkor', away: 'clb_navbahor', comp: 'Superliga', kickoff: atHour(3, 18, 0) },
    { stadiumId: 'std_bunyodkor', sectors: bunyodkor, home: 'clb_agmk', away: 'clb_neftchi', comp: 'Kubok', kickoff: atHour(6, 17, 0) },
    { stadiumId: 'std_paxtakor', sectors: paxtakor, home: 'clb_andijon', away: 'clb_qizilqum', comp: 'Superliga', kickoff: atHour(9, 20, 0) },
  ];

  const clubById = new Map(clubs.map((c) => [c.id, c]));

  for (const fx of fixtures) {
    const matchId = uid('mch');
    const home = clubById.get(fx.home)!;
    const away = clubById.get(fx.away)!;
    await pool.query(
      `INSERT INTO matches
         (id, stadium_id, home_club_id, away_club_id, home_team, away_team, home_short, away_short,
          home_color, away_color, competition, kickoff, country, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'UZ','ON_SALE')`,
      [matchId, fx.stadiumId, home.id, away.id, home.name, away.name, home.short, away.short,
       home.color, away.color, fx.comp, fx.kickoff.toISOString()],
    );

    for (const s of fx.sectors) {
      await pool.query(
        `INSERT INTO sector_prices (id, match_id, sector_id, price) VALUES ($1,$2,$3,$4)`,
        [uid('prc'), matchId, s.sectorId, s.price],
      );
      // O'rindiqlarni o'yinga nusxalash + har biriga match_seat yozuvi.
      await pool.query(
        `INSERT INTO match_seats (id, match_id, seat_id, status)
         SELECT 'ms_' || md5(random()::text || clock_timestamp()::text || s.id), $1, s.id, 'AVAILABLE'
         FROM seats s WHERE s.sector_id = $2`,
        [matchId, s.sectorId],
      );
    }
  }

  console.log('✅ Demo ma\'lumotlar tayyor. Barcha hisoblar uchun parol: footicket');
  console.log('   admin@footicket.uz | club@footicket.uz | cashier@footicket.uz | gate@footicket.uz | fan@footicket.uz');
}

// ─── CLI: to'liq reset + seed ──────────────────────────────────────────────
async function main() {
  await initDatabase();
  await seedDemoData({ reset: true });
  await pool.end();
}

const isMain = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('server/db/seed.ts');
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
