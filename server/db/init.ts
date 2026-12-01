import { pool, queryOne } from './database.ts';

// ─── Jadvallarni yaratish yordamchisi ──────────────────────────────────
async function createTableIfNotExists(sql: string) {
  await pool.query(sql);
}

/**
 * PostgreSQL sxemasini yaratadi (idempotent). Barcha jadvallar joriy
 * `search_path`dagi sxemaga tushadi — lokal dev'da bu `footicket` sxemasi
 * (DATABASE_URL'dagi `options=-csearch_path=footicket`), prod'da `public`.
 */
export async function initDatabase() {
  console.log('PostgreSQL sxemasini ishga tushirilyapti...');

  // Agar search_path `footicket` sxemasiga ishora qilsa — uni oldindan
  // yaratib qo'yamiz (toza muhitda birinchi ishga tushirish uchun).
  try {
    const sp = await queryOne<{ search_path: string }>('SHOW search_path');
    if (/footicket/.test(sp?.search_path || '')) {
      await pool.query('CREATE SCHEMA IF NOT EXISTS footicket');
    }
  } catch {
    /* sxema yaratish huquqi yo'q bo'lsa — joriy sxemada davom etamiz */
  }

  // ── 1. users ─────────────────────────────────────────────────────────
  // Rollar FAQAT futbol platformasiga xos (PROJECT_PLAN.md, 3-bo'lim).
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT,
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'FAN'
        CHECK(role IN ('SUPER_ADMIN','CLUB_ADMIN','CASHIER','CONTROLLER','FAN')),
      club_id TEXT,
      stadium_id TEXT,
      fail_count INTEGER NOT NULL DEFAULT 0,
      fail_day TEXT,
      blocked_until TIMESTAMPTZ,
      tokens_valid_after TIMESTAMPTZ,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)');

  // ── 2. clubs (futbol klublari) ───────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS clubs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      city TEXT,
      color TEXT DEFAULT '#0B5FFF',
      logo_url TEXT,
      country TEXT NOT NULL DEFAULT 'UZ',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  // ── 3. stadiums ──────────────────────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS stadiums (
      id TEXT PRIMARY KEY,
      club_id TEXT REFERENCES clubs(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      city TEXT,
      country TEXT NOT NULL DEFAULT 'UZ',
      template TEXT NOT NULL DEFAULT 'RECT'
        CHECK(template IN ('RECT','OVAL','SMALL_HALL','CUSTOM')),
      address TEXT,
      capacity INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_stadiums_country ON stadiums(country)');

  // ── 4. sectors (sektorlar: yarus, tur, status) ───────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS sectors (
      id TEXT PRIMARY KEY,
      stadium_id TEXT NOT NULL REFERENCES stadiums(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      side TEXT NOT NULL DEFAULT 'EAST'
        CHECK(side IN ('EAST','WEST','NORTH','SOUTH')),
      tier INTEGER NOT NULL DEFAULT 1,
      kind TEXT NOT NULL DEFAULT 'STANDARD'
        CHECK(kind IN ('STANDARD','VIP_SEATS','VIP_SKYBOX','FAN_ZONE')),
      status TEXT NOT NULL DEFAULT 'ACTIVE'
        CHECK(status IN ('ACTIVE','UNDER_MAINTENANCE','CLOSED','RESERVED','AWAY_FANS')),
      rows INTEGER NOT NULL DEFAULT 0,
      seats_per_row INTEGER NOT NULL DEFAULT 0,
      capacity INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(stadium_id, code, tier)
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_sectors_stadium ON sectors(stadium_id)');

  // ── 5. seats (o'rindiqlar) ───────────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS seats (
      id TEXT PRIMARY KEY,
      sector_id TEXT NOT NULL REFERENCES sectors(id) ON DELETE CASCADE,
      row_label TEXT NOT NULL,
      number INTEGER NOT NULL,
      kind TEXT NOT NULL DEFAULT 'SEAT'
        CHECK(kind IN ('SEAT','STANDING','WHEELCHAIR')),
      UNIQUE(sector_id, row_label, number)
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_seats_sector ON seats(sector_id)');

  // ── 6. matches (o'yinlar) ────────────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      stadium_id TEXT NOT NULL REFERENCES stadiums(id) ON DELETE CASCADE,
      home_club_id TEXT REFERENCES clubs(id) ON DELETE SET NULL,
      away_club_id TEXT REFERENCES clubs(id) ON DELETE SET NULL,
      home_team TEXT NOT NULL,
      away_team TEXT NOT NULL,
      home_short TEXT,
      away_short TEXT,
      home_color TEXT DEFAULT '#0B5FFF',
      away_color TEXT DEFAULT '#EE4444',
      competition TEXT DEFAULT 'Superliga',
      kickoff TIMESTAMPTZ NOT NULL,
      country TEXT NOT NULL DEFAULT 'UZ',
      status TEXT NOT NULL DEFAULT 'ON_SALE'
        CHECK(status IN ('SCHEDULED','ON_SALE','LIVE','FINISHED','CANCELLED')),
      return_policy INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_matches_kickoff ON matches(kickoff)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_matches_country ON matches(country)');

  // ── 7. sector_prices (o'yinga xos sektor narxlari) ───────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS sector_prices (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      sector_id TEXT NOT NULL REFERENCES sectors(id) ON DELETE CASCADE,
      price INTEGER NOT NULL DEFAULT 0,
      UNIQUE(match_id, sector_id)
    )
  `);

  // ── 8. match_seats (o'yinga xos o'rindiq holati) ─────────────────────
  // status: AVAILABLE → LOCKED (10 daq) → SOLD. Tranzaksiya oynasi order
  // darajasida (PENDING_PAYMENT) yuritiladi.
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS match_seats (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'AVAILABLE'
        CHECK(status IN ('AVAILABLE','LOCKED','SOLD')),
      locked_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      lock_expires_at TIMESTAMPTZ,
      order_id TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(match_id, seat_id)
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_match_seats_match_status ON match_seats(match_id, status)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_match_seats_lock_expires ON match_seats(lock_expires_at) WHERE status = \'LOCKED\'');

  // ── 9. orders (buyurtmalar) ──────────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      channel TEXT NOT NULL DEFAULT 'ONLINE'
        CHECK(channel IN ('ONLINE','CASHIER','ADMIN')),
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK(status IN ('PENDING','PENDING_PAYMENT','PAID','EXPIRED','CANCELLED','REFUNDED')),
      payment_method TEXT CHECK(payment_method IN ('CARD','CASH','PAYME','CLICK','UZUM')),
      total INTEGER NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ,
      extend_used BOOLEAN NOT NULL DEFAULT false,
      shift_id TEXT,
      failure_reason TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_orders_status_expires ON orders(status, expires_at)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_orders_match ON orders(match_id)');

  // ── 10. tickets (chiptalar / QR) ─────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      match_seat_id TEXT NOT NULL UNIQUE REFERENCES match_seats(id) ON DELETE CASCADE,
      code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'VALID'
        CHECK(status IN ('VALID','USED','CANCELLED')),
      used_at TIMESTAMPTZ,
      scanned_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_tickets_code ON tickets(code)');
  await pool.query('CREATE INDEX IF NOT EXISTS idx_tickets_order ON tickets(order_id)');

  // ── 11. shifts (kassir smenalari) ────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS shifts (
      id TEXT PRIMARY KEY,
      cashier_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stadium_id TEXT REFERENCES stadiums(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','CLOSED')),
      cash_total INTEGER NOT NULL DEFAULT 0,
      card_total INTEGER NOT NULL DEFAULT 0,
      tickets_count INTEGER NOT NULL DEFAULT 0,
      opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      closed_at TIMESTAMPTZ
    )
  `);
  await pool.query("CREATE INDEX IF NOT EXISTS idx_shifts_cashier_open ON shifts(cashier_id) WHERE status = 'OPEN'");

  // ── 12. email_verification_codes (OTP: ro'yxat / parol tiklash) ──────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS email_verification_codes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      type TEXT NOT NULL,
      attempt_count INTEGER NOT NULL DEFAULT 0,
      locked_until TIMESTAMPTZ,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_email_codes_lookup ON email_verification_codes(email, code)');

  // ── 13. audit_logs ───────────────────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_type TEXT,
      target_id TEXT,
      metadata TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query('CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_user_id)');

  // ── 14. system_settings ──────────────────────────────────────────────
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_by TEXT
    )
  `);

  // ── 15. security_attempts (hisob-darajasidagi kirish qulfi) ──────────
  // IP emas, MAQSADLI PRINCIPAL (userId yoki email) bo'yicha — proksi
  // rotatsiyasi bu qatlamni chetlab o'tolmaydi. Durable (restartga chidamli).
  await createTableIfNotExists(`
    CREATE TABLE IF NOT EXISTS security_attempts (
      principal TEXT PRIMARY KEY,
      fail_count INTEGER NOT NULL DEFAULT 0,
      window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      locked_until TIMESTAMPTZ
    )
  `);

  console.log('✅ PostgreSQL sxemasi tayyor.');
}
