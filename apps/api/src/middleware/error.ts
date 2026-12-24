import type { NextFunction, Request, Response } from "express";
import { ApiError, prismaErrorCode } from "../lib/errors";

// Central error handler: EVERY error response from this API has the same shape
//   { "error": "human readable message" }            (+ "details" for validation)
// so the frontend only needs one way of showing errors.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Errors we threw on purpose with a known status code.
  if (err instanceof ApiError) {
    res.status(err.status).json({
      error: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  // Known Prisma errors get friendly messages instead of raw DB errors.
  const code = prismaErrorCode(err);
  if (code === "P2002") {
    res.status(409).json({ error: "That record already exists" });
    return;
  }
  if (code === "P2025") {
    res.status(404).json({ error: "Not found" });
    return;
  }
  if (code === "P2003") {
    res
      .status(409)
      .json({ error: "This record is still in use by other data and cannot be deleted" });
    return;
  }

  // Malformed JSON body sent by the client.
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: "Invalid JSON in request body" });
    return;
  }

  // Anything else is a bug: log it on the server, hide details from the client.
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Something went wrong. Please try again" });
}

// Catch-all for unknown routes, so they also return JSON (not Express HTML).
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: "Route not found" });
}
