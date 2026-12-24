import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { publicUserSelect } from "../lib/auth";
import { ApiError, asyncHandler, isUniqueViolation } from "../lib/errors";
import { requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";

const router = Router();

const TOURNAMENT_STATUSES = ["UPCOMING", "LIVE", "COMPLETED"] as const;

// GET /api/tournaments?game=BGMI&status=UPCOMING
// -> { tournaments: [{ ...tournament, teamCount, _count: { teams } }] }
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const game = typeof req.query.game === "string" ? req.query.game : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    if (status && !TOURNAMENT_STATUSES.includes(status as (typeof TOURNAMENT_STATUSES)[number])) {
      throw new ApiError(
        400,
        `status must be one of: ${TOURNAMENT_STATUSES.join(", ")}`
      );
    }

    const tournaments = await prisma.tournament.findMany({
      where: {
        ...(game ? { game: { contains: game, mode: "insensitive" as const } } : {}),
        ...(status ? { status: status as (typeof TOURNAMENT_STATUSES)[number] } : {}),
      },
      include: { _count: { select: { teams: true } } },
      orderBy: { startDate: "asc" },
    });

    res.json({
      tournaments: tournaments.map((tournament: any) => ({
        ...tournament,
        teamCount: tournament._count?.teams ?? 0,
      })),
    });
  })
);

// GET /api/tournaments/:id
// -> { tournament: { ...tournament, teams: [...captain + members],
//                    matches: [...teamA, teamB, winner] } }
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const tournament = await prisma.tournament.findUnique({
      where: { id: req.params.id },
      include: {
        teams: {
          include: {
            captain: { select: publicUserSelect },
            members: { include: { user: { select: publicUserSelect } } },
          },
        },
        matches: {
          include: { teamA: true, teamB: true, winner: true },
          orderBy: [{ round: "asc" }, { scheduledAt: "asc" }],
        },
      },
    });
    if (!tournament) {
      throw new ApiError(404, "Tournament not found");
    }
    res.json({ tournament });
  })
);

const registerTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters").max(40),
});

// POST /api/tournaments/:id/register-team (auth) { name } -> 201 { team }
// The logged-in user becomes the captain and is also added as a member.
router.post(
  "/:id/register-team",
  requireAuth,
  validate(registerTeamSchema),
  asyncHandler(async (req, res) => {
    const { name } = req.body as z.infer<typeof registerTeamSchema>;
    const tournamentId = req.params.id;

    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
    });
    if (!tournament) {
      throw new ApiError(404, "Tournament not found");
    }
    if (tournament.status === "COMPLETED") {
      throw new ApiError(409, "This tournament is already completed");
    }

    const teamCount = await prisma.team.count({ where: { tournamentId } });
    if (teamCount >= tournament.maxTeams) {
      throw new ApiError(409, "This tournament is full");
    }

    let team;
    try {
      // Transaction: create the team AND add the captain as a member,
      // or neither happens.
      team = await prisma.$transaction(async (tx: any) => {
        const created = await tx.team.create({
          data: { name, captainId: req.user!.id, tournamentId },
          include: {
            captain: { select: publicUserSelect },
            members: { include: { user: { select: publicUserSelect } } },
          },
        });
        await tx.teamMember.create({
          data: { teamId: created.id, userId: req.user!.id },
        });
        return created;
      });
    } catch (err) {
      // @@unique([tournamentId, name]) and @@unique([tournamentId, captainId]):
      // same team name twice, or same captain registering twice.
      if (isUniqueViolation(err)) {
        throw new ApiError(
          409,
          "You already have a team in this tournament, or that team name is taken"
        );
      }
      throw err;
    }

    res.status(201).json({ team });
  })
);

export default router;
