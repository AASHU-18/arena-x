import { Router } from "express";
import { z } from "zod";
// bcryptjs is the pure-JavaScript version of bcrypt: same hashing algorithm,
// but no native compilation needed, so `npm install` never breaks on Windows.
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import {
  TOKEN_COOKIE,
  publicUserSelect,
  signToken,
  toPublicUser,
  tokenCookieOptions,
} from "../lib/auth";
import { ApiError, asyncHandler, isUniqueViolation } from "../lib/errors";
import { requireAuth } from "../middleware/auth";
import { validate } from "../middleware/validate";

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

// POST /api/auth/register -> 201 { user } + httpOnly JWT cookie
router.post(
  "/register",
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body as z.infer<typeof registerSchema>;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ApiError(409, "An account with this email already exists");
    }

    // Never store the plain password — only its bcrypt hash.
    const passwordHash = await bcrypt.hash(password, 10);

    let user;
    try {
      user = await prisma.user.create({
        data: { name, email, passwordHash },
        select: publicUserSelect,
      });
    } catch (err) {
      // Race condition: two registers with the same email at the same moment.
      if (isUniqueViolation(err)) {
        throw new ApiError(409, "An account with this email already exists");
      }
      throw err;
    }

    res.cookie(TOKEN_COOKIE, signToken(user), tokenCookieOptions());
    res.status(201).json({ user: toPublicUser(user) });
  })
);

// POST /api/auth/login -> { user } + httpOnly JWT cookie
router.post(
  "/login",
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;

    const user = await prisma.user.findUnique({ where: { email } });

    // One generic message for "no such user" AND "wrong password",
    // so attackers cannot guess which emails are registered.
    const passwordMatches = user
      ? await bcrypt.compare(password, user.passwordHash)
      : false;
    if (!user || !passwordMatches) {
      throw new ApiError(401, "Invalid email or password");
    }

    res.cookie(TOKEN_COOKIE, signToken(user), tokenCookieOptions());
    res.json({ user: toPublicUser(user) });
  })
);

// POST /api/auth/logout -> { ok: true }, clears the cookie
router.post("/logout", (_req, res) => {
  const { maxAge: _maxAge, ...clearOptions } = tokenCookieOptions();
  res.clearCookie(TOKEN_COOKIE, clearOptions);
  res.json({ ok: true });
});

// GET /api/auth/me (auth) -> { user }  — frontend uses this on page load
// to check "is someone logged in, and who?"
router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

export default router;
