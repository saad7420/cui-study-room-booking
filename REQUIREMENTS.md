# Lab Final: requirements and where each one is met

CSC337 Advanced Web Technologies · Lab Final Term Exam
M. Saad Mehmood · SP23-BAI-036 · Variant 2 (A = Study room, B = Booking, 409 = time slot overlaps)

Paths are relative to the repository root. ✅ = done and checked locally. ⏳ = you still need to do this (needs your own accounts).

## Rules of the exam

| # | Requirement | Where / how | Status |
|---|---|---|---|
| R1 | Use your midterm variant (6 mod 4 = 2: Study room / Booking / slot overlaps) | `backend/src/routes/bookings.js` returns 409 `SLOT_OVERLAP` | ✅ |
| R2 | API contract: login, public paginated `/resources`, `/resources/:id`, `POST /bookings` (201/409/422), `/bookings/mine`, staff-only `PATCH /bookings/:id/status` | `backend/src/routes/auth.js`, `resources.js`, `bookings.js`; tests in `backend/test/e2e.test.js` (10/10 pass) | ✅ |
| R3 | Test users `student1 / pass1234`, `staff1 / pass1234` | `backend/src/seed.js` | ✅ |
| R4 | Name and registration number in the footer of every page | `frontend/src/components/footer.tsx`, used in `src/app/layout.tsx` | ✅ |
| R5 | Submit GitHub link, live Vercel URL and screenshots | Screenshots: `evidence/screenshots/` (12 images). GitHub and Vercel links: add them to `README.md` | ⏳ push + deploy |

## Q1. Architecture and rendering strategies (7 marks)

| # | Requirement | Where / how | Status |
|---|---|---|---|
| 1.1 | Next.js App Router, TypeScript, Tailwind CSS | `frontend/` (`next 14.2`, `tsconfig.json`, `tailwind.config.ts`) | ✅ |
| 1.2 | `/` landing page with a short description and links | `frontend/src/app/page.tsx` | ✅ |
| 1.3 | `/resources` list with search and pagination | `src/app/resources/page.tsx` + `src/components/resource-browser.tsx` | ✅ |
| 1.4 | `/resources/[id]` detail; unknown id shows a custom 404 page | `src/app/resources/[id]/page.tsx`, `not-found.tsx` (real 404 status) | ✅ |
| 1.5 | `/dashboard` shows the user's bookings | `src/app/dashboard/page.tsx` + `src/components/dashboard-client.tsx` | ✅ |
| 1.6 | Shared layout with navigation bar and footer | `src/app/layout.tsx`, `components/nav.tsx`, `components/footer.tsx` | ✅ |
| 1.7 | Server Components by default | Only interactive parts have `'use client'` | ✅ |
| 1.8 | SSG, ISR (with revalidate), SSR (dynamic, not cached), Client Component, each at least once | `/` SSG, `/resources` ISR 60 s, `/resources/[id]` and `/staff` SSR, `/dashboard` Client Component | ✅ |
| 1.9 | `DECISIONS.md`: one row per page (page, strategy, reason) | `DECISIONS.md` | ✅ |

## Q2. Data fetching, mutations and authentication (8 marks)

| # | Requirement | Where / how | Status |
|---|---|---|---|
| 2a.1 | `/dashboard` loads bookings with TanStack Query, with loading and error states | `dashboard-client.tsx` (`useQuery(['bookings','mine'])`, "Loading your bookings…", error alert with Retry) | ✅ |
| 2a.2 | Form to create a booking for a chosen room; optimistic update; rollback on API error | `booking-form.tsx`; `useMutation` with `onMutate` (adds a temporary "saving…" item), `onError` (restores the previous list), `onSettled` (refetch) | ✅ |
| 2a.3 | On 409 show the API's message next to the form, clearly | Red alert box at the top of the form: "Booking conflict (409) · Time slot overlaps another booking · Already booked: …" (`evidence/screenshots/09-dashboard-409-conflict.png`) | ✅ |
| 2b.1 | NextAuth Credentials provider calls the API login; session includes the role | `frontend/src/lib/auth.ts` (`authorize` → `POST /api/v1/auth/login`; `jwt`/`session` callbacks add `role`) | ✅ |
| 2b.2 | Middleware protects `/dashboard` (redirect to login) and `/staff` (staff role only) | `frontend/src/middleware.ts` | ✅ |
| 2b.3 | Server-side role check again where staff data is returned | `src/app/staff/page.tsx` (`getServerSession`), `src/app/api/staff/route.ts` and `api/staff/bookings/[id]/status/route.ts` (`getToken` + role check → 401/403) | ✅ |

## Q3. Testing (5 marks)

| # | Requirement | Where / how | Status |
|---|---|---|---|
| 3.1 | 2 component tests (Jest + React Testing Library) | `src/components/booking-form.test.tsx` (empty-input validation, 409 message), `src/components/resource-card.test.tsx` (availability) — 4 tests | ✅ |
| 3.2 | 1 Playwright E2E: log in as student1, create a booking, check it appears in the list | `frontend/e2e/booking.spec.ts` (also checks 409 + rollback). Output: `evidence/e2e-output.txt`, `evidence/e2e.png` | ✅ |
| 3.3 | Screenshot of `npm test` with all tests passing → `evidence/tests.png` | `evidence/tests.png` (rendered from the real output in `evidence/tests-output.txt`) | ✅ |

## Q4. Logging, monitoring and deployment (6 marks)

| # | Requirement | Where / how | Status |
|---|---|---|---|
| 4.1 | `GET /api/health`: status, uptime, timestamp, `dependencies.api` up/down; 200 healthy, 503 when API is down | `frontend/src/app/api/health/route.ts` (checked: 200 with API up, 503 with API stopped) | ✅ |
| 4.2 | pino; middleware reads or creates `x-correlation-id`, sets it on the response; every log line of the request has it | `src/middleware.ts` + `src/lib/logger.ts` (pino child logger per request) | ✅ |
| 4.3 | Two or more log lines of one request with the same ID, from `curl -H "x-correlation-id: exam-<regno>"` → `evidence/logs.txt` | `evidence/logs.txt` (3 lines with `exam-SP23-BAI-036`) | ✅ |
| 4.4 | Deploy to Vercel; API base URL as a Vercel environment variable (not committed) | Code reads `process.env.API_BASE_URL`; `.env*` files are git-ignored; steps in `README.md` → "Deploy to Vercel" | ⏳ deploy |
| 4.5 | Live site shows the footer; live `/api/health` responds | After deployment, take screenshots of both | ⏳ deploy |

## Before you submit

1. Create a GitHub repository and push this folder.
2. Deploy `backend/` (API) and `frontend/` to Vercel, following the steps in `README.md`.
3. Put both links in `README.md`, and take two screenshots: the live home page (with the footer) and the live `/api/health`.
4. Submit: GitHub link, Vercel URL, and the `evidence/` screenshots.
