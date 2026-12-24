# Arena X — API Documentation

Base URL (local): `http://localhost:4000`
All responses are JSON. Errors always look like `{ "error": "message" }`
(validation errors may also include `details`).

## Authentication

Auth uses a **JWT in an httpOnly cookie** named `token`. The browser sends it
automatically; frontend code never reads or stores the token. Passwords are
stored only as bcrypt hashes and are **never** returned by any endpoint.

Roles: `PLAYER` (default) and `ADMIN`. Admin endpoints return `403` for players
and `401` when not logged in.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create account |
| POST | `/api/auth/login` | — | Log in |
| POST | `/api/auth/logout` | — | Log out (clears cookie) |
| GET | `/api/auth/me` | Player | Current user |

```http
POST /api/auth/register
Content-Type: application/json

{ "name": "Abhishek", "email": "abhishek@example.com", "password": "secret123" }
```
```json
201 Created
{ "user": { "id": "clx...", "name": "Abhishek", "email": "abhishek@example.com", "role": "PLAYER" } }
```
Duplicate email → `409`. Wrong login password → `401` (generic message, so
attackers cannot tell whether the email exists). Auth routes are rate-limited.

## Public data

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | `{ "ok": true }` — is the API up? |
| GET | `/api/stats/public` | Live home-page stats |
| GET | `/api/stations?date=2027-01-10` | Stations + `bookedSlots` for that date |
| GET | `/api/tournaments?game=BGMI&status=UPCOMING` | Tournament list (filters optional) |
| GET | `/api/tournaments/:id` | One tournament with teams and matches (bracket) |
| GET | `/api/leaderboard` | Rankings sorted by points |

```json
GET /api/stats/public
{ "stats": { "tournaments": 3, "stations": 16, "players": 6, "totalPrizePool": 155000 } }
```

```json
GET /api/stations?date=2027-01-10
{ "stations": [ { "id": "clx...", "name": "PC-01", "type": "PC",
  "specs": "RTX 4070, 240Hz monitor", "pricePerHour": 149, "status": "ACTIVE",
  "row": 1, "column": 1, "bookedSlots": ["18:00"] } ] }
```
`bookedSlots` lists start-times already taken that day, so the seat map can
grey them out. Live updates also arrive over Socket.IO (see below).

## Bookings

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/bookings` | Player | Create a booking (status `PENDING`) |
| GET | `/api/bookings/me` | Player | My bookings (with station) |
| POST | `/api/bookings/:id/cancel` | Owner/Admin | Cancel a booking |

```http
POST /api/bookings
{ "stationId": "clx...", "date": "2027-01-10", "startTime": "18:00", "endTime": "20:00" }
```
```json
201 Created
{ "booking": { "id": "clx...", "stationId": "clx...", "date": "2027-01-10T00:00:00.000Z",
  "startTime": "18:00", "endTime": "20:00", "status": "PENDING", "totalAmount": 298 } }
```

Rules enforced on the **server** (never trust the browser):
- `totalAmount` is calculated from the station's `pricePerHour` × hours.
- End time must be after start time; the date cannot be in the past; the
  station must be `ACTIVE`.
- **No double booking:** the database has a unique constraint on
  `(stationId, date, startTime)`. If two users click at the same moment, one
  succeeds and the other gets:
  `409 { "error": "That slot was just booked by someone else. Please pick another slot." }`

## Payments (Razorpay test mode)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/payments/order` | Player | Create Razorpay order for a booking |
| POST | `/api/payments/verify` | Player | Verify payment signature, confirm booking |
| POST | `/api/payments/dev-confirm` | Player | **Local development only** — confirm without payment |

Flow: create booking → `POST /api/payments/order { "bookingId": "..." }` →
frontend opens Razorpay Checkout with the returned `order` + `keyId` →
frontend sends the result to `/api/payments/verify`:

```http
POST /api/payments/verify
{ "bookingId": "clx...", "razorpay_order_id": "order_...",
  "razorpay_payment_id": "pay_...", "razorpay_signature": "..." }
```

The server recomputes `HMAC_SHA256(order_id + "|" + payment_id, key_secret)`
and compares it in constant time. Only then, in one database transaction,
the payment becomes `PAID` and the booking `CONFIRMED`. A bad signature
returns `400` and nothing is confirmed.

If Razorpay keys are missing/placeholders in `.env`, `/order` returns
`503` with a clear explanation instead of crashing. `/dev-confirm` exists so
the full booking flow can be demoed locally without Razorpay keys; it returns
`404` when `NODE_ENV=production`.

## Tournaments & teams

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/tournaments/:id/register-team` | Player | Register my team |

```http
POST /api/tournaments/clx.../register-team
{ "name": "Delhi Dragons" }
```
The logged-in user becomes captain and is added as a member. Errors:
tournament full → `409`; team name taken or you already registered → `409`;
tournament already completed → `409`.

## Player dashboard

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/dashboard/me` | Player | Profile + my bookings + my teams + my matches |

## Admin

All admin endpoints need an `ADMIN` account (`403` otherwise).

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/stats` | Users, stations, tournaments, bookings, revenue (₹, from PAID payments) |
| GET | `/api/admin/users` | All users (no password hashes) |
| POST | `/api/admin/tournaments` | Create tournament |
| PATCH | `/api/admin/tournaments/:id` | Update tournament |
| DELETE | `/api/admin/tournaments/:id` | Delete tournament |
| POST | `/api/admin/stations` | Create station |
| PATCH | `/api/admin/stations/:id` | Update station |
| DELETE | `/api/admin/stations/:id` | Delete station |
| PATCH | `/api/admin/matches/:id/score` | Update score `{ scoreA, scoreB, status?, winnerId? }` |

## Live updates (Socket.IO)

Connect to the API origin (`http://localhost:4000`). Server → client events:

| Event | When | Payload |
|---|---|---|
| `seat:booked` | A booking is created/confirmed | `{ stationId, date, startTime }` |
| `score:updated` | Admin updates a match score | `{ matchId, scoreA, scoreB, status }` |
| `leaderboard:updated` | Rankings may have changed | `{}` (refetch `/api/leaderboard`) |

## Status codes used
`200` ok · `201` created · `400` validation/bad signature · `401` not logged
in / wrong credentials · `403` not admin / not owner · `404` not found ·
`409` conflict (double booking, duplicate email/team, tournament full) ·
`429` rate limited · `503` payments not configured.
