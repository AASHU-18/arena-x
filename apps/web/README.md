# Arena X Web

Next.js 14 (App Router) + TypeScript + Tailwind CSS + Framer Motion frontend.
Dark theme, one neon violet accent, responsive and accessible.

```bash
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev                  # http://localhost:3000
npm run build
```

Pages: home, tournaments + detail/brackets, booking seat map, leaderboard,
login/register, player dashboard, admin dashboard. All data is fetched
client-side from the API, so the build never depends on the backend running.
