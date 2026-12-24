import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";
import { ApiError } from "../lib/errors";

// validate(schema): checks req.body against a zod schema before the handler runs.
// - Invalid body -> 400 { error: "Validation failed", details: [...] }
// - Valid body   -> req.body is replaced with the parsed value
//   (unknown fields sent by the client are stripped, defaults applied).
export function validate(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      next(new ApiError(400, "Validation failed", details));
      return;
    }
    req.body = result.data;
    next();
  };
}
