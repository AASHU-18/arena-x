// Arena X — Seed data
// Run with: npm run db:seed
// Creates demo stations, tournaments and users so the app looks alive on day one.
// Demo passwords are hashed with bcrypt, exactly like real sign-ups.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Arena X database...");

  // --- Demo users (admin + players) ---
  const passwordHash = await bcrypt.hash("password123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@arenax.gg" },
    update: {},
    create: { name: "Arena Admin", email: "admin@arenax.gg", passwordHash, role: "ADMIN" },
  });

  const playerNames = ["Abhishek", "Rohan", "Priya", "Karan", "Sneha", "Arjun"];
  const players = [];
  for (const name of playerNames) {
    const user = await prisma.user.upsert({
      where: { email: `${name.toLowerCase()}@arenax.gg` },
      update: {},
      create: { name, email: `${name.toLowerCase()}@arenax.gg`, passwordHash, role: "PLAYER" },
    });
    players.push(user);
    // Give every player a leaderboard row with some starting points
    await prisma.leaderboard.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, wins: Math.floor(Math.random() * 15), losses: Math.floor(Math.random() * 8), points: 100 + Math.floor(Math.random() * 200) },
    });
  }

  // --- Gaming stations: 12 PCs (3 rows x 4) + 4 consoles ---
  const stations = [];
  for (let row = 1; row <= 3; row++) {
    for (let col = 1; col <= 4; col++) {
      const n = (row - 1) * 4 + col;
      stations.push({
        name: `PC-${String(n).padStart(2, "0")}`,
        type: "PC" as const,
        specs: n <= 4 ? "RTX 4070, 240Hz monitor, mechanical keyboard" : "RTX 4060, 165Hz monitor",
        pricePerHour: n <= 4 ? 149 : 99,
        row,
        column: col,
      });
    }
  }
  stations.push(
    { name: "PS5-01", type: "PS5" as const, specs: "PlayStation 5, 55-inch 4K TV", pricePerHour: 199, row: 4, column: 1 },
    { name: "PS5-02", type: "PS5" as const, specs: "PlayStation 5, 55-inch 4K TV", pricePerHour: 199, row: 4, column: 2 },
    { name: "XBOX-01", type: "XBOX" as const, specs: "Xbox Series X, 55-inch 4K TV", pricePerHour: 179, row: 4, column: 3 },
    { name: "XBOX-02", type: "XBOX" as const, specs: "Xbox Series X, 55-inch 4K TV", pricePerHour: 179, row: 4, column: 4 },
  );
  for (const station of stations) {
    await prisma.station.upsert({ where: { name: station.name }, update: {}, create: station });
  }

  // --- Tournaments ---
  const tournaments = [
    { title: "BGMI Winter Clash", game: "BGMI", prizePool: 50000, entryFee: 199, startDate: new Date("2027-01-10T10:00:00"), maxTeams: 64 },
    { title: "Valorant Rising Cup", game: "Valorant", prizePool: 75000, entryFee: 299, startDate: new Date("2027-01-17T10:00:00"), maxTeams: 32 },
    { title: "Free Fire Arena League", game: "Free Fire", prizePool: 30000, entryFee: 99, startDate: new Date("2027-01-24T10:00:00"), maxTeams: 48 },
  ];
  const createdTournaments = [];
  for (const t of tournaments) {
    const existing = await prisma.tournament.findFirst({ where: { title: t.title } });
    createdTournaments.push(existing ?? (await prisma.tournament.create({ data: t })));
  }

  // --- Demo teams + bracket matches for the first tournament ---
  // So the tournament page, brackets and dashboards look alive immediately.
  const firstTournament = createdTournaments[0];
  const teamNames = ["Delhi Dragons", "Team Nova", "Pixel Kings", "Shadow Ops"];
  const teams = [];
  for (let i = 0; i < teamNames.length; i++) {
    const captain = players[i];
    const team = await prisma.team.upsert({
      where: { tournamentId_name: { tournamentId: firstTournament.id, name: teamNames[i] } },
      update: {},
      create: { name: teamNames[i], captainId: captain.id, tournamentId: firstTournament.id },
    });
    teams.push(team);
    // Captain + one more player as members (skip duplicates on re-seed)
    for (const member of [captain, players[(i + 2) % players.length]]) {
      await prisma.teamMember.upsert({
        where: { teamId_userId: { teamId: team.id, userId: member.id } },
        update: {},
        create: { teamId: team.id, userId: member.id },
      });
    }
  }
  const existingMatches = await prisma.match.count({ where: { tournamentId: firstTournament.id } });
  if (existingMatches === 0) {
    await prisma.match.createMany({
      data: [
        { tournamentId: firstTournament.id, round: 1, teamAId: teams[0].id, teamBId: teams[1].id, scoreA: 13, scoreB: 9, winnerId: teams[0].id, status: "COMPLETED" },
        { tournamentId: firstTournament.id, round: 1, teamAId: teams[2].id, teamBId: teams[3].id, scoreA: 7, scoreB: 7, status: "LIVE" },
        { tournamentId: firstTournament.id, round: 2, teamAId: teams[0].id, status: "SCHEDULED" },
      ],
    });
  }

  console.log(`Done. Admin: ${admin.email} | Players: ${players.length} | Stations: ${stations.length} | Tournaments: ${tournaments.length}`);
  console.log("Demo login for all seed users: password123 (change/remove before any real deployment)");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
