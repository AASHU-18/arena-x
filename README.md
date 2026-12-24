# 🏆 Arena X — Esports Arena Platform

A production-quality, full-stack esports arena platform where players **book gaming stations** (PC / PS5 / Xbox), **join tournaments**, and follow a **live leaderboard**. Built as a portfolio project with clean, commented, interview-friendly code.

## 🎮 Live Demo

👉 **[Try the live demo](https://aashu-18.github.io/arena-x-live-demo/)** — interactive preview with demo data (booking flow, tournaments, leaderboard, dashboards). Full production code is in this repository.

## 📸 Screenshots

| Home | Booking (seat map) |
|---|---|
| ![Home](screenshots/home.png) | ![Booking](screenshots/booking.png) |

| Tournaments | Leaderboard |
|---|---|
| ![Tournaments](screenshots/tournaments.png) | ![Leaderboard](screenshots/leaderboard.png) |

## ✨ Features
- **Home** — hero, live stats, upcoming tournaments, pricing
- **Tournaments** — list with game/status filters, details, team registration, brackets grouped by round
- **Booking** — date + hourly time slot + visual seat map, live seat updates over Socket.IO, **no double booking guaranteed by the database**
- **Payments** — Razorpay test mode with **server-side signature verification**
- **Leaderboard** — live rankings, refreshed in real time
- **Player dashboard** — profile, bookings (with cancel), teams, match history
- **Admin dashboard** — stats & revenue, manage tournaments/stations/users, update match scores live
- **Auth** — register/login with JWT in httpOnly cookies, bcrypt password hashing, player/admin roles

## 🛠 Tech Stack
| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS, Framer Motion |
| Backend | Node.js, Express, REST API, Socket.IO |
| Database | PostgreSQL with Prisma ORM |
| Auth | JWT in httpOnly cookies, bcrypt, roles (player / admin) |
| Payments | Razorpay (test mode), verified on the server |
| Tests | Vitest + Supertest (auth & booking, Prisma mocked) |

## 🏗 Architecture
```
┌─────────────────────────┐   REST (JSON, cookies)   ┌──────────────────────────┐
│  Next.js frontend       │ ───────────────────────▶ │  Express API             │
│  apps/web  (:3000)      │                          │  apps/api  (:4000)       │
│  Tailwind + Framer      │ ◀─────────────────────── │  zod validation          │
│  Motion, seat map       │   Socket.IO live events  │  rate limiting, JWT auth │
└─────────────────────────┘   seat:booked            └────────────┬─────────────┘
                             score:updated                       │ Prisma ORM
                             leaderboard:updated                 ▼
                                                    ┌──────────────────────────┐
                                                    │  PostgreSQL              │
                                                    │  9 tables (prisma/)      │
                                                    └──────────────────────────┘
```

## 📁 Folder Structure
```
arena-x/
├── apps/
│   ├── web/            # Next.js frontend (app/, components/, lib/)
│   └── api/            # Express backend (src/routes, middleware, socket, tests/)
├── prisma/
│   ├── schema.prisma   # Database schema — single source of truth
│   └── seed.ts         # Demo data: 16 stations, 3 tournaments, teams, matches, users
├── docs/
│   ├── API.md          # Every endpoint with examples
│   └── DEPLOYMENT.md   # Vercel + Render/Railway + Neon/Supabase guide
├── docker-compose.yml  # Local PostgreSQL in one command
└── .env.example        # Environment template (never commit real .env)
```

## 🚀 Run It Locally (step by step)

You need: **Node.js 18+** and **Docker Desktop** (for PostgreSQL), or a free
Neon/Supabase database URL instead of Docker.

```bash
# 1. Unzip the project and open a terminal inside the arena-x folder

# 2. Install everything (root + api + web)
npm run install:all

# 3. Create your environment file
cp .env.example .env
cp apps/api/.env.example apps/api/.env
#    Windows PowerShell:  copy .env.example .env
#                         copy apps\api\.env.example apps\api\.env
#    (defaults already match docker-compose; add Razorpay test keys if you have them)

# 4. Start PostgreSQL
docker compose up -d

# 5. Create the database tables + demo data
npm run db:migrate      # name the migration: init
npm run db:seed

# 6. Start the backend (terminal 1)  -> http://localhost:4000
npm run dev:api

# 7. Start the frontend (terminal 2) -> http://localhost:3000
npm run dev:web
```

Open **http://localhost:3000**. Demo logins (from seed data):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@arenax.gg` | `password123` |
| Player | `abhishek@arenax.gg` | `password123` |

> ⚠️ Change/remove these demo accounts before any real deployment.
> Without Razorpay keys, booking still works locally via the clearly-labelled
> "dev confirm" button (disabled automatically in production).

## 🧪 Tests
```bash
npm test                # API tests: auth + booking (17 tests, no database needed)
npm --prefix apps/api run typecheck
npm --prefix apps/web run typecheck
npm --prefix apps/web run build
```

## 🎓 Interview Talking Points
- **No double booking:** a unique constraint on `(stationId, date, startTime)`
  means PostgreSQL itself rejects the second simultaneous booking — stronger
  than checking in code first (which has a race condition).
- **Payments verified on the server:** the booking confirms only after the
  Razorpay HMAC signature is verified in the backend, inside one transaction.
- **Auth:** passwords stored as bcrypt hashes; JWT in an httpOnly cookie so
  JavaScript (and XSS) cannot read the token; role middleware guards admin routes.
- **Never trust the browser:** booking price is computed on the server from the
  station's rate; every input is validated with zod; auth routes are rate-limited.
- **Live updates:** Socket.IO pushes `seat:booked`, `score:updated` and
  `leaderboard:updated` so seat maps and rankings update without refresh.
- **Testing without a database:** Prisma is mocked in tests, including a fake
  P2002 unique-constraint error to prove double booking returns `409`.

## 📚 Docs
- [API documentation](docs/API.md)
- [Deployment guide](docs/DEPLOYMENT.md)

## ✅ Build Progress
- [x] Module 1 — Setup + database schema + seed data
- [x] Module 2 — Auth (JWT cookies, bcrypt, roles) + tests
- [x] Module 3 — Booking (seat map, double-booking protection) + tests
- [x] Module 4 — Payments (Razorpay test mode, server verification)
- [x] Module 5 — Tournaments, teams, brackets
- [x] Module 6 — Live updates (Socket.IO) + leaderboard
- [x] Module 7 — Player & admin dashboards
- [x] Module 8 — Design polish, API docs, deployment guide

## 👤 Author
**Abhishek Kumar Jha** — B.Tech Computer Science (2026), New Delhi, India
