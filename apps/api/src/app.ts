import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth";
import stationRoutes from "./routes/stations";
import bookingRoutes from "./routes/bookings";
import paymentRoutes from "./routes/payments";
import tournamentRoutes from "./routes/tournaments";
import leaderboardRoutes from "./routes/leaderboard";
import dashboardRoutes from "./routes/dashboard";
import statsRoutes from "./routes/stats";
import adminRoutes from "./routes/admin";
import { errorHandler, notFoundHandler } from "./middleware/error";

// The Express app is built here WITHOUT calling listen(), so tests can
// import it and hit it with supertest. src/index.ts starts the real server.
const app = express();

// CORS: only our frontend origin may call the API, and credentials:true
// lets the browser send/receive the httpOnly login cookie cross-origin.
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Rate limiting: a generous limit for all API traffic, and a stricter one
// for auth endpoints (slows down password-guessing attacks).
// Skipped in tests so the suite never trips the limiter.
const skipInTests = () => process.env.NODE_ENV === "test";

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  message: { error: "Too many requests. Please try again later." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  message: { error: "Too many login attempts. Please try again later." },
});

app.use("/api", generalLimiter);

// Health check for deployment platforms / uptime monitors.
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/stations", stationRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/tournaments", tournamentRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
