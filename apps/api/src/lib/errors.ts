import type { NextFunction, Request, RequestHandler, Response } from "express";

// An error we throw on purpose, with the HTTP status we want to send back.
// The central error handler (middleware/error.ts) turns it into { error: "..." }.
export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Express 4 does not catch errors thrown inside async handlers,
// so we wrap every handler with this: any throw/rejection goes to next(),
// which lands in the central error handler. No try/catch boilerplate per route.
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Prisma error codes we care about:
//   P2002 = unique constraint violated (e.g. double booking, duplicate email)
//   P2025 = record to update/delete was not found
//   P2003 = foreign key constraint (record is still referenced by other rows)
// We check the `code` property instead of importing Prisma error classes,
// which keeps this simple and easy to mock in tests.
export function prismaErrorCode(err: unknown): string | undefined {
  if (err && typeof err === "object" && "code" in err) {
    return String((err as { code: unknown }).code);
  }
  return undefined;
}

export function isUniqueViolation(err: unknown): boolean {
  return prismaErrorCode(err) === "P2002";
}
