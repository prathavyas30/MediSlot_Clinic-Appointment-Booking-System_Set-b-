# MediSlot — Clinic Appointment Booking System

MediSlot is a full-stack Clinic Appointment Booking System built with **MongoDB, Express, React (Vite), and Node.js**, implementing the five Google Stitch MediSlot UI screens with consistent **Indian Rupee (`₹`)** billing, JWT role-based authentication, `node-cache` doctor directory caching, database-level double-booking prevention, event-driven asynchronous reminders, and React route-level lazy loading.

---

## Features

- **Role-Based Authentication & Authorization:** Patient registration (`bcryptjs` password hashing, forced `patient` role) and Patient/Doctor/Admin login issuing 1-hour JWT Bearer tokens.
- **Public Doctor Directory with 60s Caching:** `GET /api/v1/doctors` uses `node-cache` (`stdTTL: 60`, key `doctors:all`) returning `X-Cache: MISS` / `X-Cache: HIT` headers, automatically invalidated when a doctor toggles availability (`PATCH /api/v1/doctors/:id`).
- **Appointment Booking & Fee Rules (₹):** Server-side calculation (`100%` for `in-person`, `Math.round(fee * 0.8)` for `video`), midnight-UTC date normalization, pre-DB input validation, and rejection of past dates, invalid slots, and unavailable doctors.
- **Atomic Double-Booking Prevention & Slot Reuse:** Compound partial unique index `{ doctorId: 1, date: 1, timeSlot: 1 }` (`partialFilterExpression: { isActive: true }`) prevents concurrent duplicate bookings (`409 Conflict`), while cancellation sets `isActive: false` to release the slot for rebooking.
- **Strict Appointment Status Workflow:** Forward-only doctor progression (`booked → checked-in → in-consultation → completed`) and owner-only cancellation of `booked` appointments.
- **Event-Driven Reminders:** Custom `AppointmentEventEmitter` emits `'appointment-booked'` after DB save; a decoupled listener simulates a 2-second reminder job asynchronously without delaying the HTTP `201` response.
- **Stitch UI & Lazy-Loaded Doctor Panel:** Responsive Tailwind UI with `AuthContext`, `ProtectedRoute`, reusable `AppointmentCard`, live API data, and `React.lazy` code splitting for `DoctorPanelPage`.

---

## Technology Stack

- **Frontend:** React 18, Vite 5, React Router DOM 6, Axios, Tailwind CSS 3 (`@tailwindcss/forms`), Alata / Instrument Sans / Source Code Pro fonts, Material Symbols Outlined
- **Backend:** Node.js 22 (ESM), Express 4, MongoDB + Mongoose 8, `jsonwebtoken`, `bcryptjs`, `node-cache`, Node `EventEmitter`, `cors`, `dotenv`
- **Testing:** Node.js native test runner (`node --test`), `mongodb-memory-server`

---

## Project Structure

```text
.
├── .env.example
├── .gitignore
├── DESIGN.md
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/db.js
│   │   ├── controllers/
│   │   ├── events/appointmentEvents.js
│   │   ├── listeners/reminderListener.js
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── seed/seedData.js
│   │   └── utils/
│   └── tests/
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── api/axiosClient.js
        ├── components/
        ├── context/AuthContext.jsx
        ├── pages/
        └── utils/formatters.js
```

---

## Setup & Running Instructions

### 1. Environment Variables

Copy the example files (never commit `.env` files with real secrets):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**Backend (`backend/.env`):**
- `PORT` — API port (default `5000`)
- `MONGO_URI` — MongoDB connection string (local `mongodb://127.0.0.1:27017/medislot` or MongoDB Atlas URI)
- `JWT_SECRET` — Strong secret string for signing JWTs
- `JWT_EXPIRES_IN` — Token lifetime (`1h`)
- `CLIENT_URL` — Allowed CORS origin (`http://localhost:5173`)
- `NODE_ENV` — `development` or `production`

**Frontend (`frontend/.env`):**
- `VITE_API_BASE_URL` — Backend API base URL (`http://localhost:5000/api/v1`)

### 2. Backend Setup, Seeding & Start

```bash
cd backend
npm install
npm run seed    # Repeatable/idempotent: seeds 5 doctors (1 unavailable) + patient & admin
npm run dev     # Starts API on http://localhost:5000/api/v1
```

#### Development Seed Accounts (Local/Exam Testing Only)
- **Patient:** `maya.lin@medislot.org` / `clinicPass2026`
- **Doctor (Available — Cardiology, ₹800):** `dr.sharma@medislot.org` / `doctorPass2026`
- **Doctor (Available — Dermatology, ₹600):** `dr.vance@medislot.org` / `doctorPass2026`
- **Doctor (Unavailable — Orthopedics, ₹900):** `dr.mansoor@medislot.org` / `doctorPass2026`
- **Admin:** `admin@medislot.org` / `adminPass2026`

### 3. Frontend Setup & Start

```bash
cd frontend
npm install
npm run dev     # Starts Vite dev server on http://localhost:5173
```

---

## All Eight API Endpoints (`/api/v1`)

| # | Method | Endpoint | Access / Role | Status Codes | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `POST` | `/api/v1/auth/register` | Public | `201`, `400`, `409` | Register a patient account (`role` forced to `patient`, password hashed via `bcryptjs`, returns JWT). |
| 2 | `POST` | `/api/v1/auth/login` | Public | `200`, `400`, `401` | Authenticate user and return 1-hour JWT Bearer token (no password hash). |
| 3 | `GET` | `/api/v1/doctors` | Public | `200` | List all doctors with 60s `node-cache` (`X-Cache: MISS` / `HIT`). |
| 4 | `PATCH` | `/api/v1/doctors/:id` | `doctor` (owner) | `200`, `400`, `401`, `403`, `404` | Toggle own `isAvailable` flag and invalidate `doctors:all` cache key. |
| 5 | `POST` | `/api/v1/appointments` | `patient` | `201`, `400`, `401`, `403`, `404`, `409` | Book appointment, compute `₹` fee server-side, prevent double booking, emit `appointment-booked`. |
| 6 | `GET` | `/api/v1/appointments/my` | `patient` | `200`, `401`, `403` | Fetch logged-in patient's appointments sorted newest first, populated with doctor `name` & `specialization`. |
| 7 | `PATCH` | `/api/v1/appointments/:id/cancel` | `patient` (owner) | `200`, `400`, `401`, `403`, `404` | Cancel own `booked` appointment and set `isActive: false` to free the slot. |
| 8 | `PATCH` | `/api/v1/appointments/:id/status` | `doctor` (assigned) | `200`, `400`, `401`, `403`, `404` | Advance assigned appointment status: `booked → checked-in → in-consultation → completed`. |

### Authentication Using JWT Bearer Tokens

Include the token returned by `/api/v1/auth/login` or `/api/v1/auth/register` in protected requests:

```http
Authorization: Bearer <your_jwt_token>
```

---

## Richardson Maturity Model

The MediSlot REST API satisfies **Richardson Maturity Model Level 2**, because it organizes domain entities into distinct resource URIs (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/appointments/:id/cancel`, `/api/v1/appointments/:id/status`) and uses standard HTTP methods (`GET`, `POST`, `PATCH`) with semantic HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not implement Level 3 HATEOAS hypermedia links in JSON payloads.

---

## Appointment Rules, Fee Calculation & Status Progression

- **Allowed Morning Slots (8):** `09:00`, `09:30`, `10:00`, `10:30`, `11:00`, `11:30`, `12:00`, `12:30`.
- **Date Normalization:** Dates (`YYYY-MM-DD`) are validated pre-DB (rejecting malformed, non-existent, or past dates with `400`) and normalized to midnight UTC (`00:00:00.000Z`).
- **Fee Calculation (`₹`):**
  - `in-person`: `100%` of `doctor.consultationFee`
  - `video`: `Math.round(doctor.consultationFee * 0.8)` (`80%` rounded to nearest rupee)
- **Status Progression:** `booked → checked-in → in-consultation → completed`; only `booked` appointments may transition to `cancelled` (`isActive: false`).

---

## Task 4 – Appointment Booking and EventEmitter Evidence

### Double-Booking Protection & EventEmitter
- **Schema Index:** `{ doctorId: 1, date: 1, timeSlot: 1 }` with `{ unique: true, partialFilterExpression: { isActive: true } }` ensures concurrent bookings collide atomically at MongoDB (`11000` → `409 Conflict`), while cancelled appointments set `isActive: false` and release the slot.
- **EventEmitter (`backend/src/events/appointmentEvents.js`):** `AppointmentEventEmitter extends EventEmitter` emits `'appointment-booked'` with `{ appointmentNo, doctorName, date, timeSlot }` right after `Appointment.create`.
- **Reminder Listener (`backend/src/listeners/reminderListener.js`):** Logs `[REMINDER] start`, simulates a 2000ms non-blocking delay via `setTimeout`, and logs `[REMINDER] done` with async error catching so HTTP `201` returns immediately.

### Observed Non-Blocking Server Logs
```text
[REMINDER] start 2026-12-08T09:59:41.399Z | appointmentNo=MS179672398139839770 doctor="Dr. Ananya Sharma" date=2026-12-13 timeSlot=09:00
[POST] [/api/v1/appointments] [201] [14 ms]
...
[REMINDER] done 2026-12-08T09:59:43.414Z | appointmentNo=MS179672398139839770 doctor="Dr. Ananya Sharma" date=2026-12-13 timeSlot=09:00
```
- Concurrent booking test (`Promise.all` of 2 simultaneous bookings for same doctor/date/slot): returned `[201, 409]` (`23 ms` and `21 ms`).

### Practical Exam Screenshot Placeholders
- `[Screenshot Placeholder 1]` — Successful appointment booking (`201 Created`, `MS...` appointmentNo, `₹` fee)
- `[Screenshot Placeholder 2]` — Duplicate booking rejection (`409 Conflict`)
- `[Screenshot Placeholder 3]` — Appointment cancellation (`status: "cancelled"`, `isActive: false`)
- `[Screenshot Placeholder 4]` — Cancelled slot rebooking (`201 Created`)
- `[Screenshot Placeholder 5]` — Doctor status progression (`booked → checked-in → in-consultation → completed`)
- `[Screenshot Placeholder 6]` — Reminder `start` and `done` logs (~2 seconds apart)
- `[Screenshot Placeholder 7]` — Non-blocking HTTP `201` response & `requestLogger` before `[REMINDER] done`

---

## Caching Implementation & Measured Performance (`GET /api/v1/doctors`)

`backend/src/utils/cache.js` configures `NodeCache` with `stdTTL: 60` and cache key `doctors:all`.

### Actual Measured Cache Performance (Executed via `tests/phase5.test.mjs`)

| Request # | Action / Context | `X-Cache` Header | Measured Response Time (ms) |
| :--- | :--- | :--- | :--- |
| 1 | Initial `GET /api/v1/doctors` | `MISS` | `16.57 ms` |
| 2 | Consecutive `GET /api/v1/doctors` | `HIT` | `5.19 ms` |
| 3 | Consecutive `GET /api/v1/doctors` | `HIT` | `4.83 ms` |
| 4 | Consecutive `GET /api/v1/doctors` | `HIT` | `8.00 ms` |
| 5 | Consecutive `GET /api/v1/doctors` | `HIT` | `4.38 ms` |
| 6 | Consecutive `GET /api/v1/doctors` | `HIT` | `3.30 ms` |
| 7 | `GET /api/v1/doctors` after `PATCH /api/v1/doctors/:id` | `MISS` | `9.14 ms` |
| 8 | Follow-up `GET /api/v1/doctors` | `HIT` | `4.23 ms` |

- **Average `MISS` Response Time:** `12.86 ms`
- **Average `HIT` Response Time:** `4.99 ms`
- **Difference (`Average MISS - Average HIT`):** `7.87 ms` (`~2.58x` faster end-to-end; server-side lookup drops from `~4.78 ms` DB query to `~0.12 ms` cache hit)

---

## Frontend Lazy Loading & Build-Size Comparison

`DoctorPanelPage` is loaded via `React.lazy(() => import('./pages/DoctorPanelPage'))` inside `<Suspense>` in `frontend/src/App.jsx`.

| Build Configuration | Main JS Bundle | Doctor Panel Async Chunk | CSS Bundle |
| :--- | :--- | :--- | :--- |
| **Before (Eager Import)** | `index-bhtftNl7.js`: `283.29 kB` (`gzip: 86.18 kB`) | *(bundled inside main JS)* | `25.14 kB` (`gzip: 5.34 kB`) |
| **After (`React.lazy`)** | `index-BuyPEu7h.js`: `269.61 kB` (`gzip: 84.50 kB`) | `DoctorPanelPage-CRdjo6B6.js`: `15.00 kB` (`gzip: 3.57 kB`) | `25.14 kB` (`gzip: 5.34 kB`) |

Initial patient JS payload decreased by **`13.68 kB`** (`1.68 kB` gzipped) because `DoctorPanelPage` is split into its own chunk downloaded only when a doctor visits `/doctor`.

---

## Scaling Analysis — Multiple Backend Instances

1. **In-Memory Cache Inconsistency:** `node-cache` stores `doctors:all` inside each individual Node.js process, so updating doctor availability on Instance A will not invalidate Instance B's cache until TTL expires; replacing `node-cache` with a shared Redis cache solves this across all instances.
2. **Process-Local Non-Durable Events:** Node.js `EventEmitter` is strictly in-memory and non-durable, meaning events are lost if a process crashes and never reach other instances; a message broker such as RabbitMQ or Kafka provides shared, durable event delivery.
3. **Database-Level Concurrency Control:** Because multiple instances handle requests simultaneously, application-level `findOne` checks are insufficient; MongoDB's partial unique index (`isActive: true`) or multi-document transactions enforce atomic double-booking protection across all instances.
4. **Stateless Horizontal Scaling:** Keeping Express instances stateless (JWT authentication, shared MongoDB, externalized Redis cache, and message queue) allows load-balanced horizontal scaling without sticky sessions.

---

## Build & Test Commands

```bash
# Backend integration, concurrency, cache & EventEmitter tests (uses mongodb-memory-server)
cd backend
npm test

# Frontend production build (verifies TypeScript/JSX compilation & lazy chunk split)
cd frontend
npm run build
```

---

## Known Limitations

- Local `mongod` is not installed on this workstation, so automated backend verification ran against `mongodb-memory-server`; configuring a local MongoDB or MongoDB Atlas `MONGO_URI` in `backend/.env` is required before running `npm run dev` / `npm run seed` against a persistent database.
- Strictly preserving the 8 required API endpoints (`GET /api/v1/appointments/my` is patient-only), `DoctorPanelPage` manages live doctor availability (`PATCH /api/v1/doctors/:id`) and advances session appointments by ID (`PATCH /api/v1/appointments/:id/status`) rather than introducing an unrequested 9th doctor-queue GET endpoint.
