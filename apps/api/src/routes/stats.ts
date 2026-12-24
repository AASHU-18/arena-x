import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/errors";

const router = Router();

// GET /api/stats/public -> numbers for the landing page hero section,
// e.g. "12 tournaments · 20 stations · 350 players · ₹1,50,000 prize pool".
router.get(
  "/public",
  asyncHandler(async (_req, res) => {
    const [tournaments, stations, players, prizePool] = await Promise.all([
      prisma.tournament.count(),
      prisma.station.count(),
      prisma.user.count({ where: { role: "PLAYER" } }),
      prisma.tournament.aggregate({ _sum: { prizePool: true } }),
    ]);

    res.json({
      stats: {
        tournaments,
        stations,
        players,
        totalPrizePool: prizePool._sum.prizePool ?? 0,
      },
    });
  })
);

export default router;
