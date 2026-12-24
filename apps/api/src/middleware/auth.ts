import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { TOKEN_COOKIE, publicUserSelect, toPublicUser, verifyToken } from "../lib/auth";
import { ApiError, asyncHandler } from "../lib/errors";

// requireAuth: reads the JWT from the httpOnly cookie, verifies it,
// then loads the fresh user row from the DB (so role changes apply immediately)
// and attaches it as req.user. Missing/invalid token -> 401.
export const requireAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = req.cookies?.[TOKEN_COOKIE] as string | undefined;
    if (!token) {
      throw new ApiError(401, "Please log in to continue");
    }

    let payload: { sub: string; role: string };
    try {
      payload = verifyToken(token);
    } catch {
      throw new ApiError(401, "Your session has expired. Please log in again");
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: publicUserSelect,
    });
    if (!user) {
      throw new ApiError(401, "Please log in to continue");
    }

    req.user = toPublicUser(user);
    next();
  }
);

// requireAdmin: use AFTER requireAuth. Non-admins get 403 Forbidden.
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== "ADMIN") {
    next(new ApiError(403, "Admin access required"));
    return;
  }
  next();
}
