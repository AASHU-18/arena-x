# Arena X API

Express + TypeScript backend: REST API, Socket.IO live events, JWT cookie auth,
Razorpay test-mode payments, Prisma/PostgreSQL.

```bash
npm install
npm run dev        # http://localhost:4000 (tsx watch)
npm test           # vitest + supertest, Prisma mocked — no database needed
npm run typecheck
npm run build && npm start
```

Environment: see `../../.env.example` (DATABASE_URL, JWT_SECRET, CLIENT_URL,
RAZORPAY_*). Full endpoint list: [../../docs/API.md](../../docs/API.md).
