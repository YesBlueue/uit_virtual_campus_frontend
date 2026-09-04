# UIT Virtual Campus Frontend

Next.js frontend for the UIT Virtual Campus project.

## Local Setup

Create a local `.env.local` file from `.env.example`:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
NEXT_PUBLIC_SUPABASE_URL=<project URL>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
```

Only public browser-safe values belong in frontend env files. Do not add database credentials, Supabase service-role keys, secret keys, or JWT signing secrets.

Install dependencies and run the app:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Auth Flow

The frontend uses Supabase Auth only for identity authentication:

```text
Login
  -> Supabase Auth
  -> Supabase access token
  -> Spring Boot GET /api/me
  -> role-based UI bootstrap
```

Application data and application identity come from the Spring Boot API. The frontend does not query Supabase application tables directly.

Student signup is student-only:

```text
Signup form
  -> load AcademicGroup reference data from Spring Boot
  -> Supabase Auth signup
  -> authenticated POST /api/me/student-profile
  -> Spring Boot GET /api/me
  -> student dashboard
```

The signup form submits `academicGroupId` only. AcademicGroup determines timetable identity: Year 1/2 groups use `SECTION`; Year 3-5 groups use `MAJOR`. Public signup never sends or assigns `ADMIN` or `CLUB_LEADER`. If Supabase email confirmation is required and no session is returned, the frontend stores only non-sensitive pending onboarding fields in session storage and completes onboarding after the first confirmed sign-in.

## Role Routing

After a successful login, the frontend calls `GET /api/me` and routes from backend roles:

- `ADMIN` routes to `/admin/dashboard`, which currently redirects to `/admin/approvals`.
- `STUDENT` routes to `/student/dashboard`.
- `CLUB_LEADER` routes to `/student/dashboard`.
- If a user has `ADMIN` plus another role, admin routing takes priority.
- If a user has both `STUDENT` and `CLUB_LEADER`, the student shell is used for now.

Frontend route guards protect `/student/**` for `STUDENT` or `CLUB_LEADER`, and `/admin/**` for `ADMIN`. These guards are UX protection only; the backend remains the security authority for all data access.

## Campus API Integration

Campus rooms, buildings, and floors use the Spring Boot API as the source of truth. The frontend calls `GET /api/rooms`, `GET /api/rooms/search?query=...`, `GET /api/rooms/{roomId}`, and the related building/floor endpoints through the shared authenticated API client.

`RoomResponse.modelObjectId` is retained for the later Three.js mapping to object names or equivalent metadata. Room availability is not integrated in this phase, so the campus UI does not present static availability as real state.

## Verification

```bash
npm run lint
npm run build
```
