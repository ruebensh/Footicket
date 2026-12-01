// Footicket frontend tiplari — server/auth/session.ts va DB sxemasiga mos.

export type Role = 'SUPER_ADMIN' | 'CLUB_ADMIN' | 'CASHIER' | 'CONTROLLER' | 'FAN';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  phone?: string | null;
  club_id?: string | null;
  is_active: boolean;
  email_verified: boolean;
  created_at: string;
}

export interface Club {
  id: string;
  name: string;
  short_name: string;
  logo_url?: string | null;
  city: string;
  created_at: string;
}

export interface Stadium {
  id: string;
  name: string;
  city: string;
  shape: 'OVAL' | 'RECT';
  capacity: number;
  created_at: string;
}

export type SectorStatus = 'ACTIVE' | 'UNDER_MAINTENANCE' | 'CLOSED' | 'RESERVED' | 'AWAY_FANS';
export type SectorZone = 'STANDARD' | 'VIP_SEATS' | 'VIP_SKYBOX' | 'FAN_ZONE';

export interface Sector {
  id: string;
  stadium_id: string;
  name: string;
  row_count: number;
  seats_per_row: number;
  zone: SectorZone;
  status: SectorStatus;
  entry_gate?: string | null;
}

export type SeatStatus = 'AVAILABLE' | 'LOCKED' | 'PENDING_PAYMENT' | 'SOLD' | 'DISABLED';

export interface Seat {
  id: string;
  sector_id: string;
  row: number;
  number: number;
  status: SeatStatus;
}

export interface SectorPrice {
  match_id: string;
  sector_id: string;
  price: number;
}

export interface Match {
  id: string;
  home_club_id: string;
  away_club_id: string;
  stadium_id: string;
  kickoff_at: string;
  status: 'SCHEDULED' | 'CANCELLED' | 'FINISHED';
  home_club?: Club;
  away_club?: Club;
  stadium?: Stadium;
  created_at: string;
}

export type OrderStatus = 'PENDING_PAYMENT' | 'PAID' | 'CANCELLED' | 'EXPIRED';

export interface Order {
  id: string;
  user_id: string;
  match_id: string;
  total_amount: number;
  status: OrderStatus;
  payment_method?: 'CASH' | 'CARD' | null;
  expires_at?: string | null;
  created_at: string;
}

export type TicketStatus = 'ACTIVE' | 'USED' | 'REFUNDED' | 'CANCELLED';

export interface Ticket {
  id: string;
  order_id: string;
  user_id: string;
  match_id: string;
  seat_id: string;
  sector_name: string;
  row: number;
  seat_number: number;
  price: number;
  code: string;
  status: TicketStatus;
  used_at?: string | null;
  created_at: string;
  match?: Match;
}
