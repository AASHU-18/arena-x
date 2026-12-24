// Teach TypeScript that Express requests can carry `req.user`,
// which the requireAuth middleware fills in after verifying the JWT cookie.
import type { PublicUser } from "../lib/auth";

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
    }
  }
}

export {};
