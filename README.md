# EventPulse — Event Ticket Booking System

A full-stack Event Ticket Booking System built using **Test-Driven Development (TDD)** with a **Node.js + TypeScript + Express + SQLite** REST API and a **React + TypeScript + Tailwind CSS** single-page application.

---

## Features

### Authentication & Role-Based Access
- JWT-based authentication (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`).
- Password hashing with `bcryptjs`.
- Role-based authorization (`user` and `admin`). Public registration always assigns the `user` role.

### Events & Search
- Admin-only creation (`POST /api/events`), editing (`PUT /api/events/:id`), deletion (`DELETE /api/events/:id`), and seat replenishment (`POST /api/events/:id/add-seats`).
- Unique `eventCode` enforcement (case-insensitive check returning `409 Conflict` on duplicates).
- Upcoming events listing (`GET /api/events`) and multi-criteria search (`GET /api/events/search`) by keyword (`q`), `name`, `venue`, `category`, date range (`startDate`, `endDate`), and price range (`minPrice`, `maxPrice`).

### Ticket Booking & Cancellations
- Atomic SQLite transactions for ticket booking (`POST /api/events/:id/book`) and cancellation (`POST /api/bookings/:id/cancel`).
- Enforces whole-number ticket counts (`>= 1` and `<= seatsAvailable`), blocks bookings for past/started events, and preserves historical `totalPrice` snapshots at booking time.
- Cancellations are restricted to the booking owner prior to event start time, prevent double-cancellation, and atomically return tickets to `seatsAvailable`.
- Personal booking history (`GET /api/bookings/me`) enriched with event details.

### Frontend SPA
- Responsive dark-slate UI built with React 18, TypeScript, Tailwind CSS, and Lucide icons.
- Login & registration forms with demo Admin autofill option.
- Event dashboard with live search/filtering, ticket-count booking modal with total calculation, and disabled `Book` button for sold-out or already-started events.
- `My Bookings` page with status badges and `Cancel` button for eligible bookings.
- Admin controls (`Add Event`, `Add Seats`, `Edit`, `Delete`) shown exclusively to admin users.

---

## Tech Stack

- **Backend**: Node.js, TypeScript, Express, `better-sqlite3` (file-backed SQLite with WAL mode & foreign keys), `jsonwebtoken`, `bcryptjs`
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React
- **Testing**: Vitest, Supertest (against temporary file-backed SQLite databases), React Testing Library, `@vitest/coverage-v8`

---

## Local Setup & Running

### Prerequisites
- Node.js 18+ (tested with Node v22.18.0) and npm

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
The API server starts on `http://localhost:4000` and automatically initializes and seeds the SQLite database at `backend/data/events.sqlite`.

**Default Seeded Admin Credentials** (configurable in `backend/.env`):
- **Email**: `admin@eventhub.com`
- **Password**: `Admin@123`

### 2. Frontend Setup
In a second terminal:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests to `http://localhost:4000`.

### Production Build
```bash
# Backend
cd backend && npm run build && npm start

# Frontend
cd frontend && npm run build && npm run preview
```

---

## API Reference

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user (`role: 'user'`) and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Return logged-in user profile |
| `GET` | `/api/events` | Authenticated | List upcoming events (`?includePast=true` optional) |
| `GET` | `/api/events/search` | Authenticated | Filter by `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin | Create a new event |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats (`{ "seats": 50 }`) |
| `POST` | `/api/events/:id/book` | Authenticated | Book tickets (`{ "tickets": 2 }`) |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a confirmed booking before event start |

---

## Screenshots

### Sign In / Registration
![Login Screen](docs/screenshots/01-login.png)

### Events Dashboard & Admin Controls
![Events Dashboard](docs/screenshots/02-events-dashboard.png)

### Live Booking & Cancellation Verification
![Cancellation Toast & Restored Seats](docs/screenshots/03-live-verification.png)

---

## Test Report

### Backend Test Suite (`cd backend && npm run test:coverage`)
- **Test Files**: 4 passed (`auth.test.ts`, `events.test.ts`, `bookings.test.ts`, `seedAndValidation.test.ts`)
- **Tests**: 27 passed (27/27)
- **Coverage (`@vitest/coverage-v8`)**:
  - Statements: **94.36%**
  - Branches: **83.58%**
  - Functions: **100%**
  - Lines: **94.36%**

### Frontend Test Suite (`cd frontend && npm test`)
- **Test Files**: 1 passed (`src/App.test.tsx`)
- **Tests**: 4 passed (4/4) — covering auth form toggling, disabled Book buttons on sold-out/started events, booking cancellation button visibility, and Admin role controls.

---

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini)**: Used inside the IDE workspace as a pair-programming assistant throughout the full TDD lifecycle.

### How I Used AI
- **Architecture & Database Design**: Used Antigravity to structure the Express layered architecture (`routes` → `services` → `repositories`) and SQLite schema with atomic transactions (`db.transaction`) to prevent race conditions and seat overselling.
- **Test-Driven Development (Red-Green-Refactor)**: Followed a strict Red → Green → Refactor workflow across authentication, events CRUD/search, bookings/cancellations, and React components, committing failing tests before each implementation and refactoring shared validation helpers afterward.
- **Debugging & Verification**: Used AI-assisted builds and live browser testing to catch Express 5 `req.params` typing (`string | string[]`), Vite 6 vs Vitest `PluginOption` type mismatches, and `/api` proxy connectivity during local integration verification.
- **Documentation**: Generated the API reference table and setup steps, verified against actual test outputs and live browser runs.

### Reflection
Using AI alongside strict TDD kept the workflow disciplined: writing failing integration and component tests first made the expected contracts explicit and caught edge cases (like price snapshots on historical bookings, double-cancellation guards, and button role matching in React Testing Library) early before shipping.

---

## Prompts Archive

Raw session chat history belongs in the [`prompts/`](prompts/) directory.
