# Rendering strategy decisions

CSC337 Lab Final · M. Saad Mehmood (SP23-BAI-036) · Variant 2 (A = Study room, B = Booking)

Server Components are the default everywhere. Only the parts that need the
browser (search box, booking form, session status, staff buttons) are Client
Components (`'use client'`).

| Page | Strategy | Reason |
|---|---|---|
| `/` | **SSG** (`export const dynamic = 'force-static'`) | The landing page has no per-user or changing data, so it is rendered once at build time and served from the CDN. Fastest possible load. |
| `/resources` | **ISR** (`export const revalidate = 60`) | The study-room catalogue changes rarely (only when staff add or edit a room). Page 1 is pre-rendered and regenerated in the background at most every 60 seconds, so it is fast and still up to date. Search and pagination then run in a Client Component (`ResourceBrowser`) with TanStack Query, using the ISR data as `initialData`. |
| `/resources/[id]` | **SSR**, dynamic and not cached (`export const dynamic = 'force-dynamic'`, `fetch(..., { cache: 'no-store' })`) | The room page must show the current state of the room (open or closed) on every request, and an unknown id must return a real 404 status with the custom not-found page (`notFound()` → `resources/[id]/not-found.tsx`). |
| `/dashboard` | **Client Component** (CSR, static shell + `DashboardClient`) | The data is private to the signed-in student and changes as they book. TanStack Query fetches it in the browser with loading and error states, and the booking mutation updates the list optimistically. Nothing private is pre-rendered. The route is protected by middleware. |
| `/staff` | **SSR**, dynamic (`force-dynamic`) | Staff-only and must always be fresh. The Server Component checks the role again on the server (`getServerSession`) before it loads any data, so it does not rely only on the middleware. |
| `/login` | SSG shell + Client Component form | The form needs `signIn()` from NextAuth in the browser. The page itself has no data. |

Build output (`npm run build`) confirms it: `/`, `/resources` (revalidate 60 s),
`/dashboard` and `/login` are `○ Static`, while `/resources/[id]` and `/staff` are `ƒ Dynamic`.
