# CUI Campus Resource Booking Service — Variant 2 (Study Room)

CSC337 Advanced Web Technologies · Lab Midterm API, updated for the **Lab Final** · M. Saad Mehmood (SP23-BAI-036)

> **Lab Final changes:** login with `{ username, password }` returning `{ accessToken, user }`;
> public paginated `GET /resources?page=&limit=&q=` and `GET /resources/:id`; `GET /bookings/mine`;
> `POST /bookings` returns 422 for invalid input; `PATCH /bookings/:id/status` is staff-only;
> test users `student1 / pass1234` and `staff1 / pass1234`; default port 4000; `api/index.js` for Vercel.

| | |
|---|---|
| **A (catalogue)** | Study room |
| **B (booking)** | Booking (`startTime`, `endTime`) |
| **409 rule** | Time slot overlaps another booking |
| **Live event** | `slot:taken` |

**Stack (as drawn in the paper design):** Node.js + Express · JWT auth + RBAC middleware · MongoDB (Mongoose) · Redis (cache + Socket.IO adapter) · Socket.IO · plain HTML/JS client.

## Run it

```bash
npm install
cp .env.example .env     # edit JWT_SECRET, MONGO_URI, REDIS_URL
npm start                # http://localhost:4000
```

* Leave `MONGO_URI` empty → in-memory database (demo only, data lost on restart).
* Leave `REDIS_URL` empty (or Redis down) → in-process cache; app still works.
* Demo accounts are seeded on first start (`SEED_DEMO_DATA=true`):

| Role | Email | Password |
|---|---|---|
| student | student@cui.edu.pk | student123 |
| staff | staff@cui.edu.pk | staff123 |
| admin | admin@cui.edu.pk | admin123 |

Open the site in two browsers (student + staff) to watch live events.

## Tests

```bash
npm test                                   # in-process cache
REDIS_URL=redis://127.0.0.1:6379 npm test  # against real Redis
```

`test/e2e.test.js` checks all 7 rules of the brief (RBAC, ownership, nested URI, forward-only status, 409 on overlap incl. a 12-way race, caching + invalidation, live-event privacy).

## API (all under `/api/v1`, JSON, `Authorization: Bearer <jwt>`)

| Method | URI | Who | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | always creates a **student** |
| POST | `/auth/login` | public | returns JWT |
| GET | `/auth/me` | any | |
| GET | `/rooms` | any | **cached** (Redis), header `X-Cache: HIT/MISS` |
| GET | `/rooms/:id` | any | **cached** |
| GET | `/rooms/:id/availability?from&to` | any | taken slots, no user info |
| POST / PUT / DELETE | `/rooms[/:id]` | staff, admin | DELETE → 409 if upcoming bookings |
| GET | `/rooms/:id/bookings` | staff, admin | nested URI |
| POST | `/bookings` | student | **409** `SLOT_OVERLAP` |
| GET | `/bookings` | student: own · staff/admin: all | `?status=&roomId=` |
| GET | `/bookings/:id` | owner, staff, admin | |
| PATCH | `/bookings/:id/status` | student: cancel own · staff/admin: any valid step | **409** `INVALID_TRANSITION` |
| DELETE | `/bookings/:id` | owner, staff, admin | soft cancel |
| GET / PATCH | `/users`, `/users/:id/role` | admin | |

## Live events (Socket.IO, JWT in `auth.token`)

| Event | Audience | Payload |
|---|---|---|
| `slot:taken` | everyone | `{roomId, startTime, endTime}` |
| `slot:released` | everyone | `{roomId, startTime, endTime}` |
| `room:changed` | everyone | `{type, room}` |
| `booking:created` | owner + staff | booking |
| `booking:updated` | owner + staff | booking |
