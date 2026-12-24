import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { publicUserSelect } from "../lib/auth";
import { asyncHandler } from "../lib/errors";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitLeaderboardUpdated, emitScoreUpdated } from "../socket";

const router = Router();

// Every admin route requires a logged-in ADMIN user (401 if logged out,
// 403 if logged in as a normal player).
router.use(requireAuth, requireAdmin);

// ---------- Stats & users ----------

// GET /api/admin/stats -> { stats: { users, stations, tournaments, bookings, revenue } }
// revenue is in rupees: Payment.amount is stored in paise, so we divide by 100.
router.get(
  "/stats",
  asyncHandler(async (_req, res) => {
    const [users, stations, tournaments, bookings, paid] = await Promise.all([
      prisma.user.count(),
      prisma.station.count(),
      prisma.tournament.count(),
      prisma.booking.count(),
      prisma.payment.aggregate({
        where: { status: "PAID" },
        _sum: { amount: true },
      }),
    ]);

    res.json({
      stats: {
        users,
        stations,
        tournaments,
        bookings,
        revenue: (paid._sum.amount ?? 0) / 100,
      },
    });
  })
);

// GET /api/admin/users -> { users } (passwordHash is never selected)
router.get(
  "/users",
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: { ...publicUserSelect, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ users });
  })
);

// ---------- Tournaments (create / update / delete) ----------

const tournamentSchema = z.object({
  title: z.string().trim().min(2).max(100),
  game: z.string().trim().min(1).max(50),
  prizePool: z.number().int().min(0),
  entryFee: z.number().int().min(0).default(0),
  startDate: z.string().min(1), // ISO date/datetime string, converted below
  maxTeams: z.number().int().positive(),
  status: z.enum(["UPCOMING", "LIVE", "COMPLETED"]).default("UPCOMING"),
  bannerUrl: z.string().url().nullable().optional(),
});

router.post(
  "/tournaments",
  validate(tournamentSchema),
  asyncHandler(async (req, res) => {
    const data = req.body as z.infer<typeof tournamentSchema>;
    const tournament = await prisma.tournament.create({
      data: { ...data, startDate: new Date(data.startDate) },
    });
    res.status(201).json({ tournament });
  })
);

router.patch(
  "/tournaments/:id",
  validate(tournamentSchema.partial()),
  asyncHandler(async (req, res) => {
    const data = req.body as Partial<z.infer<typeof tournamentSchema>>;
    const tournament = await prisma.tournament.update({
      where: { id: req.params.id },
      data: {
        ...data,
        ...(data.startDate ? { startDate: new Date(data.startDate) } : {}),
      },
    });
    res.json({ tournament });
  })
);

router.delete(
  "/tournaments/:id",
  asyncHandler(async (req, res) => {
    await prisma.tournament.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);

// ---------- Stations (create / update / delete) ----------

const stationSchema = z.object({
  name: z.string().trim().min(1).max(30),
  type: z.enum(["PC", "PS5", "XBOX"]),
  specs: z.string().trim().min(1).max(200),
  pricePerHour: z.number().int().positive(),
  status: z.enum(["ACTIVE", "MAINTENANCE"]).default("ACTIVE"),
  row: z.number().int().min(0),
  column: z.number().int().min(0),
});

router.post(
  "/stations",
  validate(stationSchema),
  asyncHandler(async (req, res) => {
    const station = await prisma.station.create({ data: req.body });
    res.status(201).json({ station });
  })
);

router.patch(
  "/stations/:id",
  validate(stationSchema.partial()),
  asyncHandler(async (req, res) => {
    const station = await prisma.station.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json({ station });
  })
);

router.delete(
  "/stations/:id",
  asyncHandler(async (req, res) => {
    await prisma.station.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);

// ---------- Match scores ----------

const scoreSchema = z.object({
  scoreA: z.number().int().min(0),
  scoreB: z.number().int().min(0),
  status: z.enum(["SCHEDULED", "LIVE", "COMPLETED"]).optional(),
  winnerId: z.string().nullable().optional(),
});

// PATCH /api/admin/matches/:id/score { scoreA, scoreB, status?, winnerId? }
// Updates the score and pushes it live to every connected browser via
// Socket.IO ("score:updated" + "leaderboard:updated"), so spectators see
// the new score without refreshing.
router.patch(
  "/matches/:id/score",
  validate(scoreSchema),
  asyncHandler(async (req, res) => {
    const match = await prisma.match.update({
      where: { id: req.params.id },
      data: req.body,
      include: { teamA: true, teamB: true, winner: true },
    });

    emitScoreUpdated(match);
    emitLeaderboardUpdated({ matchId: match.id, tournamentId: match.tournamentId });

    res.json({ match });
  })
);

export default router;
