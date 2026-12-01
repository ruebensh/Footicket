import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const clubs = [
  { id: 'paxtakor', name: 'Paxtakor', shortName: 'PAX', city: 'Toshkent', color: '#1d4ed8' },
  { id: 'nasaf', name: 'Nasaf', shortName: 'NAS', city: 'Qarshi', color: '#ca8a04' },
  { id: 'bunyodkor', name: 'Bunyodkor', shortName: 'BUN', city: 'Toshkent', color: '#2563eb' },
  { id: 'navbahor', name: 'Navbahor', shortName: 'NAV', city: 'Namangan', color: '#7c3aed' },
  { id: 'agmk', name: 'AGMK', shortName: 'AGM', city: 'Olmaliq', color: '#b45309' },
  { id: 'neftchi', name: 'Neftchi', shortName: 'NEF', city: 'Farg‘ona', color: '#047857' },
  { id: 'andijon', name: 'Andijon', shortName: 'AND', city: 'Andijon', color: '#be123c' },
  { id: 'qizilqum', name: 'Qizilqum', shortName: 'QIZ', city: 'Navoiy', color: '#c2410c' },
];

type SectorSpec = {
  code: string;
  name: string;
  side: string;
  kind: string;
  rows: number;
  seatsPerRow: number;
  price: number;
};

const rectSectors: SectorSpec[] = [
  { code: 'E', name: 'Sharq tribuna', side: 'EAST', kind: 'STANDARD', rows: 5, seatsPerRow: 8, price: 50000 },
  { code: 'W', name: 'G‘arb tribuna', side: 'WEST', kind: 'STANDARD', rows: 5, seatsPerRow: 8, price: 40000 },
  { code: 'N', name: 'Shimol VIP', side: 'NORTH', kind: 'VIP_SEATS', rows: 3, seatsPerRow: 6, price: 150000 },
  { code: 'S', name: 'Janub fan-zona', side: 'SOUTH', kind: 'FAN_ZONE', rows: 2, seatsPerRow: 8, price: 25000 },
];

const ovalSectors: SectorSpec[] = [
  { code: 'E', name: 'Sharq tribuna', side: 'EAST', kind: 'STANDARD', rows: 5, seatsPerRow: 8, price: 60000 },
  { code: 'W', name: 'G‘arb tribuna', side: 'WEST', kind: 'STANDARD', rows: 5, seatsPerRow: 8, price: 45000 },
  { code: 'N', name: 'Markaziy VIP', side: 'NORTH', kind: 'VIP_SEATS', rows: 3, seatsPerRow: 6, price: 180000 },
  { code: 'S', name: 'Janub fan-zona', side: 'SOUTH', kind: 'FAN_ZONE', rows: 2, seatsPerRow: 8, price: 30000 },
];

async function wipe() {
  await prisma.ticket.deleteMany();
  await prisma.matchSeat.deleteMany();
  await prisma.order.deleteMany();
  await prisma.shift.deleteMany();
  await prisma.sectorPrice.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.sector.deleteMany();
  await prisma.match.deleteMany();
  await prisma.stadium.deleteMany();
  await prisma.club.deleteMany();
  await prisma.user.deleteMany();
}

async function buildStadium(id: string, name: string, city: string, template: string, specs: SectorSpec[]) {
  const stadium = await prisma.stadium.create({
    data: { id, name, city, country: 'UZ', template },
  });
  const sectors = [];
  for (const spec of specs) {
    const sector = await prisma.sector.create({
      data: {
        stadiumId: stadium.id,
        code: spec.code,
        name: spec.name,
        side: spec.side,
        kind: spec.kind,
        rows: spec.rows,
        seatsPerRow: spec.seatsPerRow,
      },
    });
    const seats = [];
    for (let r = 1; r <= spec.rows; r++) {
      for (let n = 1; n <= spec.seatsPerRow; n++) {
        seats.push({ sectorId: sector.id, rowLabel: String(r), number: n });
      }
    }
    await prisma.seat.createMany({ data: seats });
    sectors.push({ sector, price: spec.price });
  }
  return { stadium, sectors };
}

function atHour(daysFromNow: number, hour: number, minute: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  await wipe();
  const password = await bcrypt.hash('footicket', 10);

  await prisma.user.createMany({
    data: [
      { name: 'Platforma admin', email: 'admin@footicket.uz', passwordHash: password, role: 'SUPER_ADMIN' },
      { name: 'Klub menejeri', email: 'club@footicket.uz', passwordHash: password, role: 'CLUB_ADMIN' },
      { name: 'Stadion kassiri', email: 'cashier@footicket.uz', passwordHash: password, role: 'CASHIER' },
      { name: 'Nazoratchi', email: 'gate@footicket.uz', passwordHash: password, role: 'CONTROLLER' },
      { name: 'Muxlis', email: 'fan@footicket.uz', passwordHash: password, role: 'FAN', phone: '+998901112233' },
    ],
  });

  await prisma.club.createMany({ data: clubs });

  const paxtakor = await buildStadium('std_paxtakor', 'Paxtakor stadioni', 'Toshkent', 'OVAL', ovalSectors);
  const bunyodkor = await buildStadium('std_bunyodkor', 'Bunyodkor stadioni', 'Toshkent', 'RECT', rectSectors);

  const fixtures = [
    {
      stadium: paxtakor,
      homeTeam: 'Paxtakor',
      awayTeam: 'Nasaf',
      homeShort: 'PAX',
      awayShort: 'NAS',
      homeColor: '#1d4ed8',
      awayColor: '#ca8a04',
      competition: 'Superliga',
      kickoff: atHour(2, 19, 30),
    },
    {
      stadium: bunyodkor,
      homeTeam: 'Bunyodkor',
      awayTeam: 'Navbahor',
      homeShort: 'BUN',
      awayShort: 'NAV',
      homeColor: '#2563eb',
      awayColor: '#7c3aed',
      competition: 'Superliga',
      kickoff: atHour(3, 18, 0),
    },
    {
      stadium: bunyodkor,
      homeTeam: 'AGMK',
      awayTeam: 'Neftchi',
      homeShort: 'AGM',
      awayShort: 'NEF',
      homeColor: '#b45309',
      awayColor: '#047857',
      competition: 'Kubok',
      kickoff: atHour(6, 17, 0),
    },
    {
      stadium: paxtakor,
      homeTeam: 'Andijon',
      awayTeam: 'Qizilqum',
      homeShort: 'AND',
      awayShort: 'QIZ',
      homeColor: '#be123c',
      awayColor: '#c2410c',
      competition: 'Superliga',
      kickoff: atHour(9, 20, 0),
    },
  ];

  for (const fixture of fixtures) {
    const match = await prisma.match.create({
      data: {
        stadiumId: fixture.stadium.stadium.id,
        homeTeam: fixture.homeTeam,
        awayTeam: fixture.awayTeam,
        homeShort: fixture.homeShort,
        awayShort: fixture.awayShort,
        homeColor: fixture.homeColor,
        awayColor: fixture.awayColor,
        competition: fixture.competition,
        kickoff: fixture.kickoff,
      },
    });

    for (const { sector, price } of fixture.stadium.sectors) {
      await prisma.sectorPrice.create({
        data: { matchId: match.id, sectorId: sector.id, price },
      });
      const seats = await prisma.seat.findMany({ where: { sectorId: sector.id } });
      await prisma.matchSeat.createMany({
        data: seats.map((seat) => ({ matchId: match.id, seatId: seat.id, status: 'AVAILABLE' })),
      });
    }
  }

  console.log('Footicket seed tayyor. Parol hammaga: footicket');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
