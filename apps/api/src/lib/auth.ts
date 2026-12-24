import jwt from "jsonwebtoken";
import type { CookieOptions } from "express";

// JWT secret comes from the environment. The fallback below is ONLY so the
// project runs locally out of the box — set a real JWT_SECRET in .env,
// and never use this fallback in production.
const JWT_SECRET = process.env.JWT_SECRET || "dev-only-insecure-secret-change-me";

export const TOKEN_COOKIE = "token";

// The shape of a user that is safe to send to the frontend.
// passwordHash is deliberately never included anywhere.
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
}

// Prisma `select` for public user fields — use this in queries so
// passwordHash never even leaves the database layer.
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
} as const;

export function toPublicUser(user: PublicUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl ?? null,
  };
}

// Sign a JWT containing just the user id + role, valid for 7 days.
export function signToken(user: { id: string; role: string }): string {
  return jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, {
    expiresIn: "7d",
  });
}

export function verifyToken(token: string): { sub: string; role: string } {
  return jwt.verify(token, JWT_SECRET) as { sub: string; role: string };
}

// Cookie settings: httpOnly means browser JavaScript cannot read the token
// (protects against XSS stealing it). secure=true in production (HTTPS only).
export function tokenCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matches the JWT expiry
    path: "/",
  };
}
