import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/errors";

const router = Router();

// GET /api/leaderboard
// -> { leaderboard: [{ rank, user: { id, name }, wins, losses, points }] }
// Sorted by points (highest first); rank is simply the position in the list.
router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rows = await prisma.leaderboard.findMany({
      orderBy: [{ points: "desc" }, { wins: "desc" }],
      include: { user: { select: { id: true, name: true } } },
      take: 100,
    });

    res.json({
      leaderboard: rows.map((row: any, index: number) => ({
        rank: index + 1,
        user: row.user,
        wins: row.wins,
        losses: row.losses,
        points: row.points,
      })),
    });
  })
);

export default router;
