import { prisma } from './db';
import { EXTEND_MINUTES, LOCK_MINUTES, MAX_TICKETS, tashkentDay } from './format';

export class BookingError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function code() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'FT-';
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export async function releaseExpired() {
  const now = new Date();
  const pending = await prisma.order.findMany({
    where: { status: 'PENDING', expiresAt: { lt: now } },
    select: { id: true, userId: true },
  });
  if (pending.length === 0) return;

  const ids = pending.map((order) => order.id);
  await prisma.$transaction([
    prisma.matchSeat.updateMany({
      where: { orderId: { in: ids }, status: 'LOCKED' },
      data: { status: 'AVAILABLE', lockedById: null, lockExpiresAt: null, orderId: null },
    }),
    prisma.order.updateMany({
      where: { id: { in: ids }, status: 'PENDING' },
      data: { status: 'EXPIRED' },
    }),
  ]);

  for (const order of pending) {
    await registerFail(order.userId);
  }
}

async function registerFail(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== 'FAN') return;
  const day = tashkentDay();
  const failCount = user.failDay === day ? user.failCount + 1 : 1;
  let blockedUntil: Date | null = user.blockedUntil;
  if (failCount >= 4) {
    const [year, month, date] = day.split('-').map(Number);
    blockedUntil = new Date(Date.UTC(year, month - 1, date, 18, 0, 0));
  }
  await prisma.user.update({
    where: { id: userId },
    data: { failDay: day, failCount, blockedUntil },
  });
}

async function ownedCount(userId: string, matchId: string) {
  const paid = await prisma.ticket.count({
    where: { order: { userId, matchId, status: 'PAID', channel: 'ONLINE' } },
  });
  const locked = await prisma.matchSeat.count({
    where: { matchId, status: 'LOCKED', lockedById: userId },
  });
  return paid + locked;
}

export async function holdSeats(userId: string, matchId: string, matchSeatIds: string[]) {
  await releaseExpired();
  const unique = [...new Set(matchSeatIds)];
  if (unique.length === 0) throw new BookingError('Joy tanlanmagan');
  if (unique.length > MAX_TICKETS) throw new BookingError(`Bitta o‘yinga ko‘pi bilan ${MAX_TICKETS} ta chipta`);

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new BookingError('Hisob topilmadi', 401);
  if (user.role === 'FAN' && user.blockedUntil && user.blockedUntil > new Date()) {
    throw new BookingError('Bugun soat 23:00 gacha chipta olish yopiq. Juda ko‘p marta joy band qilinib, to‘lov qilinmagan.', 403);
  }

  const already = await ownedCount(userId, matchId);
  if (already + unique.length > MAX_TICKETS) {
    throw new BookingError(`Bu o‘yin uchun yana ${Math.max(0, MAX_TICKETS - already)} ta chipta olish mumkin`);
  }

  const expiresAt = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);

  return prisma.$transaction(async (tx) => {
    const seats = await tx.matchSeat.findMany({
      where: { id: { in: unique }, matchId },
      include: { seat: { include: { sector: true } } },
    });
    if (seats.length !== unique.length) throw new BookingError('Joy topilmadi');
    if (seats.some((seat) => seat.status !== 'AVAILABLE')) {
      throw new BookingError('Tanlangan joylardan biri band. Boshqasini tanlang.');
    }

    const priceRows = await tx.sectorPrice.findMany({ where: { matchId } });
    const priceOf = new Map(priceRows.map((row) => [row.sectorId, row.price]));
    const total = seats.reduce((sum, seat) => sum + (priceOf.get(seat.seat.sectorId) || 0), 0);

    const order = await tx.order.create({
      data: {
        userId,
        matchId,
        channel: 'ONLINE',
        status: 'PENDING',
        total,
        expiresAt,
      },
    });

    const updated = await tx.matchSeat.updateMany({
      where: { id: { in: unique }, status: 'AVAILABLE' },
      data: { status: 'LOCKED', lockedById: userId, lockExpiresAt: expiresAt, orderId: order.id },
    });
    if (updated.count !== unique.length) throw new BookingError('Joy band qilinmadi. Qayta urinib ko‘ring.');
    return order;
  });
}

export async function extendOrder(userId: string, orderId: string) {
  await releaseExpired();
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.userId !== userId) throw new BookingError('Buyurtma topilmadi', 404);
  if (order.status !== 'PENDING' || !order.expiresAt) throw new BookingError('Bu buyurtmani uzaytirib bo‘lmaydi');
  if (order.extendUsed) throw new BookingError('Vaqt faqat bir marta uzaytiriladi');
  const left = order.expiresAt.getTime() - Date.now();
  if (left <= 0) throw new BookingError('Vaqt tugagan');
  if (left > 90_000) throw new BookingError('Uzaytirish vaqt tugashiga 90 soniya qolganda ochiladi');

  const expiresAt = new Date(order.expiresAt.getTime() + EXTEND_MINUTES * 60 * 1000);
  await prisma.$transaction([
    prisma.order.update({ where: { id: order.id }, data: { expiresAt, extendUsed: true } }),
    prisma.matchSeat.updateMany({
      where: { orderId: order.id, status: 'LOCKED' },
      data: { lockExpiresAt: expiresAt },
    }),
  ]);
  return expiresAt;
}

export async function payOrder(userId: string, orderId: string, method: 'CARD' | 'CASH') {
  await releaseExpired();
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { seats: true },
    });
    if (!order || order.userId !== userId) throw new BookingError('Buyurtma topilmadi', 404);
    if (order.status !== 'PENDING') throw new BookingError('Buyurtma to‘lov uchun ochiq emas');
    if (!order.expiresAt || order.expiresAt.getTime() <= Date.now()) {
      throw new BookingError('Band vaqti tugagan. Joylar qayta ochildi.');
    }
    if (order.seats.length === 0) throw new BookingError('Joylar topilmadi');

    await tx.order.update({
      where: { id: order.id },
      data: { status: 'PAID', paymentMethod: method },
    });
    await tx.matchSeat.updateMany({
      where: { orderId: order.id },
      data: { status: 'SOLD', lockExpiresAt: null },
    });
    for (const seat of order.seats) {
      await tx.ticket.create({
        data: { orderId: order.id, matchSeatId: seat.id, code: code(), status: 'VALID' },
      });
    }
    return order.id;
  });
}

type SeatRow = { id: string; rowLabel: string; number: number; status: string };

export function pickAdjacent(seats: SeatRow[], qty: number) {
  const byRow = new Map<string, SeatRow[]>();
  for (const seat of seats) {
    const list = byRow.get(seat.rowLabel) || [];
    list.push(seat);
    byRow.set(seat.rowLabel, list);
  }
  for (const row of byRow.values()) {
    row.sort((a, b) => a.number - b.number);
    for (let i = 0; i <= row.length - qty; i++) {
      const slice = row.slice(i, i + qty);
      const consecutive = slice.every((seat, index) => seat.number === slice[0].number + index);
      if (consecutive && slice.every((seat) => seat.status === 'AVAILABLE')) return slice.map((seat) => seat.id);
    }
  }
  return null;
}

export async function cashierSell(input: {
  cashierId: string;
  shiftId: string;
  matchId: string;
  sectorId: string;
  qty: number;
  method: 'CASH' | 'CARD';
}) {
  await releaseExpired();
  if (input.qty < 1 || input.qty > 6) throw new BookingError('1 tadan 6 tagacha joy');

  return prisma.$transaction(async (tx) => {
    const shift = await tx.shift.findFirst({
      where: { id: input.shiftId, cashierId: input.cashierId, closedAt: null },
    });
    if (!shift) throw new BookingError('Ochiq smena yo‘q', 403);

    const price = await tx.sectorPrice.findUnique({
      where: { matchId_sectorId: { matchId: input.matchId, sectorId: input.sectorId } },
    });
    if (!price) throw new BookingError('Sektor narxi topilmadi');

    const seats = await tx.matchSeat.findMany({
      where: { matchId: input.matchId, seat: { sectorId: input.sectorId } },
      include: { seat: true },
    });
    const picked = pickAdjacent(
      seats.map((seat) => ({
        id: seat.id,
        rowLabel: seat.seat.rowLabel,
        number: seat.seat.number,
        status: seat.status,
      })),
      input.qty,
    );
    if (!picked) throw new BookingError('Bu sektorda yonma-yon bo‘sh joy yetarli emas');

    const total = price.price * input.qty;
    const order = await tx.order.create({
      data: {
        userId: input.cashierId,
        matchId: input.matchId,
        channel: 'CASHIER',
        status: 'PAID',
        paymentMethod: input.method,
        total,
        shiftId: shift.id,
      },
    });
    const updated = await tx.matchSeat.updateMany({
      where: { id: { in: picked }, status: 'AVAILABLE' },
      data: { status: 'SOLD', orderId: order.id, lockedById: null, lockExpiresAt: null },
    });
    if (updated.count !== picked.length) throw new BookingError('Joylar band bo‘lib qoldi. Qayta urinib ko‘ring.');

    const tickets = [];
    for (const matchSeatId of picked) {
      tickets.push(
        await tx.ticket.create({
          data: { orderId: order.id, matchSeatId, code: code(), status: 'VALID' },
        }),
      );
    }
    await tx.shift.update({
      where: { id: shift.id },
      data: input.method === 'CASH' ? { cashTotal: { increment: total } } : { cardTotal: { increment: total } },
    });
    return { orderId: order.id, tickets, total };
  });
}

export async function scanTicket(codeValue: string) {
  const ticket = await prisma.ticket.findUnique({
    where: { code: codeValue.trim().toUpperCase() },
    include: {
      matchSeat: { include: { seat: { include: { sector: true } }, match: { include: { stadium: true } } } },
    },
  });
  if (!ticket) return { ok: false as const, message: 'Chipta topilmadi' };
  if (ticket.status === 'USED') {
    return { ok: false as const, message: 'Bu chipta allaqachon ishlatilgan', ticket };
  }
  const used = await prisma.ticket.updateMany({
    where: { id: ticket.id, status: 'VALID' },
    data: { status: 'USED', usedAt: new Date() },
  });
  if (used.count !== 1) return { ok: false as const, message: 'Chiptani yangilab bo‘lmadi' };
  return { ok: true as const, message: 'Kirishga ruxsat', ticket };
}
