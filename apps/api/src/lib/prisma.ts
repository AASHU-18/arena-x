// Single shared Prisma client for the whole API.
// Creating one client (instead of one per request) reuses the DB connection pool.
// In tests this module is replaced with an in-memory mock via vi.mock,
// so the test suite never needs a live database.
//
// NOTE ON TYPES: @prisma/client's TypeScript types are generated from
// prisma/schema.prisma by running `npm run db:generate` in the repo root
// (which downloads a Prisma engine binary). Until that has run, the import
// below has no types, so we suppress that one error with @ts-ignore and
// annotate a few callback parameters as `any` in the routes. Once
// `db:generate` has run, the real generated types take over automatically
// and full type safety applies — no code changes needed.
// @ts-ignore - types appear after `npm run db:generate` (see note above)
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
