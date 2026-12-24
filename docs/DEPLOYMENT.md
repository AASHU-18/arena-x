# Arena X — Deployment Guide

Recommended free/low-cost setup:

| Part | Service | Why |
|---|---|---|
| Database | Neon or Supabase (PostgreSQL) | Free tier, gives a `DATABASE_URL` |
| Backend API | Render or Railway | Runs Node + Socket.IO (needs a real server, not serverless) |
| Frontend | Vercel | Made for Next.js |

> Socket.IO needs a long-running server, so the API cannot go on Vercel
> serverless functions. That is why frontend and backend deploy separately.

## 1. Database (Neon / Supabase)
1. Create a free PostgreSQL project.
2. Copy its connection string — this is your production `DATABASE_URL`.
3. From your laptop, create tables and seed demo data:
   ```bash
   DATABASE_URL="<production-url>" npx prisma migrate deploy
   DATABASE_URL="<production-url>" npm run db:seed
   ```
   (`migrate deploy` applies existing migrations; never run `migrate dev`
   against production.)

## 2. Backend API (Render / Railway)
- Root directory: `apps/api`
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Environment variables:
  ```
  NODE_ENV=production
  PORT=4000            (Render/Railway may inject their own PORT — the app reads it)
  DATABASE_URL=postgresql://...        (from Neon/Supabase)
  JWT_SECRET=<long random string>
  CLIENT_URL=https://your-frontend.vercel.app
  RAZORPAY_KEY_ID=rzp_test_...         (test mode keys)
  RAZORPAY_KEY_SECRET=...
  ```
- The Prisma client must be generated during build. If your platform's build
  does not run it automatically, use:
  `npm install && npx prisma generate --schema=../../prisma/schema.prisma && npm run build`
- After deploy, check `https://your-api.onrender.com/api/health` → `{"ok":true}`.

### Cookie note (important)
Frontend and API are on different domains in production, so the auth cookie
must be `SameSite=None; Secure` and CORS must allow your exact `CLIENT_URL`
with credentials. The API already sets `secure` cookies in production; if
login "doesn't stick" after deployment, this cookie/CORS pair is the first
thing to check. Keeping both under one domain (e.g. `app.example.com` +
`api.example.com`) avoids most of these issues.

## 3. Frontend (Vercel)
- Root directory: `apps/web`
- Framework preset: Next.js (auto-detected)
- Environment variable:
  ```
  NEXT_PUBLIC_API_URL=https://your-api.onrender.com
  ```
- Deploy, then set the API's `CLIENT_URL` to the Vercel URL and redeploy the API.

## 4. Razorpay (test mode)
1. Razorpay Dashboard → Settings → API Keys → generate **Test Mode** keys.
2. Put them in the API environment variables above. Never commit real keys,
   and never put the secret in the frontend — only the key ID reaches the browser.
3. Test payments use Razorpay's test card/UPI details from their docs.
4. `/api/payments/dev-confirm` is disabled in production automatically.

## 5. Before showing it as "production"
- [ ] Change/remove seeded demo users (`password123`) — especially the admin.
- [ ] Use a strong random `JWT_SECRET` (different from local).
- [ ] Confirm `CLIENT_URL` is your real frontend origin (not `*`).
- [ ] Run `npm test` in `apps/api` and `npm run build` in `apps/web`.
- [ ] Check `/api/health`, register a fresh user, book a slot, pay in test mode.

## Local development (recap)
```bash
docker compose up -d        # PostgreSQL
npm install                 # root (Prisma)
cp .env.example .env        # fill DATABASE_URL etc.
npm run db:migrate && npm run db:seed
npm --prefix apps/api install && npm --prefix apps/api run dev   # http://localhost:4000
npm --prefix apps/web install && npm --prefix apps/web run dev   # http://localhost:3000
```
