import { Router } from "express";
import { prisma } from "../lib/prisma";
import { publicUserSelect } from "../lib/auth";
import { asyncHandler } from "../lib/errors";
import { requireAuth } from "../middleware/auth";

const router = Router();

// GET /api/dashboard/me (auth) -> everything the "My Dashboard" page needs
// in one call: { user, bookings, teams, matches }
// - bookings: my station bookings (with station info)
// - teams:    teams where I am captain OR a member (with tournament info)
// - matches:  matches involving any of those teams
router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;

    const [bookings, teams] = await Promise.all([
      prisma.booking.findMany({
        where: { userId },
        include: { station: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.team.findMany({
        where: {
          OR: [{ captainId: userId }, { members: { some: { userId } } }],
        },
        include: {
          tournament: true,
          captain: { select: publicUserSelect },
          members: { include: { user: { select: publicUserSelect } } },
        },
      }),
    ]);

    const teamIds = teams.map((team: any) => team.id);
    const matches =
      teamIds.length === 0
        ? []
        : await prisma.match.findMany({
            where: {
              OR: [{ teamAId: { in: teamIds } }, { teamBId: { in: teamIds } }],
            },
            include: {
              teamA: true,
              teamB: true,
              winner: true,
              tournament: { select: { id: true, title: true, game: true } },
            },
            orderBy: [{ scheduledAt: "asc" }, { round: "asc" }],
          });

    res.json({ user: req.user, bookings, teams, matches });
  })
);

export default router;
