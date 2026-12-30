# CUI Campus Resource Booking Service — Lab Final

**CSC337 Advanced Web Technologies · Lab Final Term Exam**
**Student:** M. Saad Mehmood · **Registration No.:** SP23-BAI-036

**Variant:** last digit 6, 6 mod 4 = **2**

| A (resource) | B (booking) | Rule that returns 409 |
|---|---|---|
| Study room | Booking | Time slot overlaps |

| | Link |
|---|---|
| GitHub repository |https://github.com/saad7420/cui-study-room-booking |
| Live Vercel URL | https://cui-study-room-booking-s62g.vercel.app/ |
| Live health check | _`<vercel-url>/api/health`_ |

## Repository layout

```
CSC337_Lab_Final/
├── backend/          Express API from the midterm, adapted to the final API contract
├── frontend/         Next.js 14 App Router + TypeScript + Tailwind (the Lab Final)
├── evidence/         tests.png, logs.txt, screenshots/, raw test outputs
├── DECISIONS.md      rendering strategy per page (Q1)
└── REQUIREMENTS.md   every exam requirement → where it is implemented
```

## Run locally

You need Node.js 20 or newer. Use two terminals.

**1. API (port 4000)**

```powershell
cd backend
npm install
copy .env.example .env
npm start
```

**2. Frontend (port 3000)**

```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Open http://localhost:3000.

Test users (seeded on start): `student1 / pass1234` (student) and `staff1 / pass1234` (staff).

## API contract (backend, under `/api/v1`)

| Method | URI | Notes |
|---|---|---|
| POST | `/auth/login` | Body `{ username, password }`. Returns `{ accessToken, user }` (`user.role` is `student` or `staff`). |
| GET | `/resources?page=&limit=&q=` | Public. Returns `{ data, meta: { page, limit, total, totalPages } }`. |
| GET | `/resources/:id` | Public. 404 if not found. |
| POST | `/bookings` | Student only. 201, **409** if the time slot overlaps, **422** if invalid. |
| GET | `/bookings/mine` | Student only. |
| PATCH | `/bookings/:id/status` | Staff only. Forward-only: pending → confirmed → completed, or cancelled. |

The midterm endpoints (`/rooms`, Socket.IO events, Redis cache, MongoDB) are still there.

## Tests

| Command | What it runs |
|---|---|
| `cd frontend && npm test` | Jest + React Testing Library: `BookingForm` (empty-input validation, 409 message) and `ResourceCard` (availability). |
| `cd frontend && npm run test:e2e` | Playwright: log in as student1, create a booking, check it appears in the list, then check a 409. Starts both servers. Uses Microsoft Edge (`channel: 'msedge'`). |
| `cd backend && npm test` | API tests: midterm rules plus the final contract (username login, public paginated resources, `/bookings/mine`, 422, staff-only PATCH). |

## Logging and health

* `GET /api/health` returns `{ status, uptime, timestamp, dependencies: { api: 'up' | 'down' } }` with **200** when healthy and **503** when the API is down.
* `src/middleware.ts` reads `x-correlation-id` (or creates a UUID), forwards it to the route handler and sets it on the response. Route handlers log with a **pino** child logger bound to that ID, so every log line of a request carries it. See `evidence/logs.txt`.

```powershell
curl.exe -i -H "x-correlation-id: exam-SP23-BAI-036" http://localhost:3000/api/health
```

## Deploy to Vercel

1. Push this repository to GitHub.
2. **Deploy the API** so Vercel can reach it. Either:
   * a second Vercel project with **Root Directory = `backend`** (uses `backend/api/index.js` and `backend/vercel.json`). Set `JWT_SECRET`, and set `MONGO_URI` (for example a free MongoDB Atlas cluster) so data is shared between serverless instances; or
   * any Node host (Render, Railway) running `npm start` in `backend/`.
3. **Deploy the frontend**: new Vercel project, **Root Directory = `frontend`**, framework Next.js.
   In **Project Settings → Environment Variables** add the following (they are not committed):
   * `API_BASE_URL` = URL of the API from step 2 (no trailing slash)
   * `NEXTAUTH_SECRET` = a long random string
   * `NEXTAUTH_URL` = the Vercel URL of the frontend
4. Open `<vercel-url>/` (the footer shows the name and registration number) and `<vercel-url>/api/health`.
