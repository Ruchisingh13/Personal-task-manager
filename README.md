# Personal Task Manager

A full-stack **Personal Task Manager** application built with **Expo (React Native + TypeScript + Expo Router)** on mobile/web and **Next.js (App Router + Prisma 7 + PostgreSQL + Better Auth)** on the backend.

---

## 1. Project Overview

This monorepo provides an end-to-end task management experience with secure authentication, user-isolated PostgreSQL persistence, offline draft preservation, failed-save retries, and idempotency-key duplicate prevention.

- **`mobile/`** — Cross-platform mobile and web client (iOS, Android, Expo Go, Web) with light/dark theme support.
- **`backend/`** — Next.js REST API server connected to PostgreSQL via Prisma ORM 7 and Better Auth.

---

## 2. Features

- **Authentication & Sessions:** Email/password signup, login, logout, persistent native session storage (`expo-secure-store`), and automatic session expiration handling (`401 SESSION_EXPIRED`).
- **Task Management (CRUD):** Create, view, edit, toggle status, and delete personal tasks (`PENDING`, `IN_PROGRESS`, `COMPLETED`).
- **Search & Filtering:** Real-time search by title/notes, status filter chips (`All`, `Pending`, `In Progress`, `Completed`), and summary count cards.
- **User-Specific Authorization:** Users can only view, update, or delete their own tasks; cross-user access attempts return `403 Forbidden`.
- **Offline Draft Preservation:** Form drafts auto-save per user in `AsyncStorage` and restore automatically when reopening the form.
- **Failed-Save Retry Queue:** Network or server failures (`5xx`) queue task saves in `AsyncStorage` with **Retry**, **Retry All**, **Discard**, and automatic retry on app resume/refresh.
- **Duplicate Prevention:** Each draft/creation carries a unique `Idempotency-Key` enforced by a PostgreSQL `(userId, idempotencyKey)` unique constraint.

---

## 3. Technologies Used

### Frontend (`mobile/`)
- **Framework:** React Native `0.88.1`, Expo SDK `58` (`~58.0.26`), React `19.3.0`
- **Navigation:** Expo Router `~58.0.32` (file-based typed routes)
- **Language:** TypeScript `~6.0.3`
- **Auth & Storage:** `better-auth ^1.7.28`, `@better-auth/expo ^1.7.28`, `expo-secure-store`, `@react-native-async-storage/async-storage`, `expo-network`

### Backend (`backend/`)
- **Framework:** Next.js `16.4.6` (App Router + Turbopack)
- **ORM & Database:** Prisma `^7.10.1`, `@prisma/client ^7.10.1`, `@prisma/adapter-pg`, `pg`, PostgreSQL
- **Authentication:** Better Auth `^1.7.28` + `@better-auth/expo ^1.7.28`
- **Language:** TypeScript `^5`

### Testing
- Node.js built-in test runner (`node:test` + `node:assert/strict`) executed with `tsx`

---

## 4. Project Structure

```text
personal-task-manager/
├── package.json                               # Root npm workspace scripts
├── .gitignore
├── README.md
├── backend/
│   ├── package.json
│   ├── next.config.ts
│   ├── tsconfig.json
│   ├── eslint.config.mjs
│   ├── prisma7.config.ts                      # Prisma 7 datasource & migration config
│   ├── prisma/
│   │   ├── schema.prisma                      # User, Session, Account, Verification, Task
│   │   └── migrations/
│   ├── lib/
│   │   ├── prisma.ts                          # PrismaPg singleton client
│   │   ├── auth.ts                            # Better Auth server config
│   │   ├── auth-session.ts                    # Session & expiration validation helper
│   │   ├── api-response.ts                    # CORS & JSON response helpers
│   │   ├── task-validation.ts                 # Request & idempotency key validation
│   │   └── generated/prisma/                  # Generated Prisma Client (gitignored)
│   ├── app/
│   │   └── api/
│   │       ├── auth/[...all]/route.ts         # Better Auth endpoints
│   │       ├── session/route.ts               # Current session & expiry check
│   │       └── tasks/
│   │           ├── route.ts                   # GET, POST /api/tasks
│   │           └── [id]/route.ts              # GET, PATCH, DELETE /api/tasks/[id]
│   └── tests/
│       ├── task-validation.test.ts            # Validation unit tests
│       └── api-integration.test.ts            # Auth, isolation & idempotency tests
└── mobile/
    ├── package.json
    ├── app.json                               # Expo config ("scheme": "mobile")
    ├── tsconfig.json
    ├── tsconfig.test.json
    ├── src/
    │   ├── app/
    │   │   ├── _layout.tsx                    # Root Stack & auth redirect guard
    │   │   ├── auth.tsx                       # Login & Signup screen
    │   │   ├── index.tsx                      # Home / Task List + Pending Sync UI
    │   │   └── task-form.tsx                  # Add & Edit Task + Offline Drafts
    │   ├── components/ui/                     # Reusable UI components
    │   ├── constants/theme.ts                 # Light/dark theme tokens
    │   ├── context/app-context.tsx            # Auth, tasks, and offline retry state
    │   ├── hooks/                             # Theme & color-scheme hooks
    │   ├── lib/
    │   │   ├── api-config.ts                  # Platform-aware backend URL resolver
    │   │   ├── auth-client.ts                 # Better Auth Expo/Web client
    │   │   ├── task-api.ts                    # Authenticated task HTTP client
    │   │   ├── offline-storage-core.ts        # Testable AsyncStorage draft/queue logic
    │   │   └── offline-storage.ts             # AsyncStorage binding
    │   └── types/task.ts                      # Shared TypeScript interfaces
    └── tests/
        └── offline-storage.test.ts            # Draft & retry queue unit tests
```

<<<<<<< HEAD
app url : https://expo.dev/accounts/ruchi_singh_13/projects/personal-task-manager/builds/d5e7cf78-46c2-406e-8d53-14464b74709a
=======
---

## 5. Installation Instructions

### Prerequisites
- **Node.js** `v20+` (tested on `v22.17.1`) and **npm**
- **PostgreSQL** database (cloud e.g. Neon, or local PostgreSQL)
- **Expo Go** app on iOS/Android (or Android Studio / Xcode / web browser)

### Install Workspace Dependencies
Run from the repository root (`personal-task-manager/`):

```powershell
npm install
```

---

## 6. Frontend Setup (`mobile/`)

The Expo app automatically selects the backend URL in [api-config.ts](file:///d:/MCA/personal-task-manager/mobile/src/lib/api-config.ts):
- **Web / iOS Simulator:** `http://localhost:3000`
- **Android Emulator:** `http://10.0.2.2:3000`
- **Physical Device (Expo Go on same Wi-Fi):** Automatically uses your machine's LAN IP (`http://<LAN_IP>:3000`) via `Constants.expoConfig.hostUri`.

Optional override in `mobile/.env` (for custom or deployed backend URLs):
```env
EXPO_PUBLIC_API_URL="http://localhost:3000"
```

---

## 7. Backend Setup (`backend/`)

Create `backend/.env` (never commit `.env` files to version control) with placeholder-style variables replaced by your own values:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require"
BETTER_AUTH_SECRET="replace-with-a-secure-32-byte-random-hex-secret"
BETTER_AUTH_URL="http://localhost:3000"
```

Optional for production origins:
```env
BETTER_AUTH_TRUSTED_ORIGINS="https://your-app-domain.com"
```

You can generate a secure secret locally with:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### REST API Endpoints

| Method | Endpoint | Auth Required | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/sign-up/email` | No | Register user with email & password |
| `POST` | `/api/auth/sign-in/email` | No | Authenticate user and create session |
| `POST` | `/api/auth/sign-out` | Cookie | Revoke session and clear cookie |
| `GET` | `/api/auth/get-session` | Cookie | Better Auth session lookup |
| `GET` | `/api/session` | Yes | Return current user & remaining session seconds (`401` if expired) |
| `GET` | `/api/tasks` | Yes | List authenticated user's tasks (optional `?status=`) |
| `POST` | `/api/tasks` | Yes | Create task (supports `Idempotency-Key` header) |
| `GET` | `/api/tasks/[id]` | Yes | Get task by ID (`403` if owned by another user) |
| `PATCH` | `/api/tasks/[id]` | Yes | Update task (`403` if owned by another user) |
| `DELETE` | `/api/tasks/[id]` | Yes | Delete task (`403` if owned by another user) |

---

## 8. PostgreSQL Configuration

Prisma 7 is configured via [prisma7.config.ts](file:///d:/MCA/personal-task-manager/backend/prisma7.config.ts) and [schema.prisma](file:///d:/MCA/personal-task-manager/backend/prisma/schema.prisma) using the `PrismaPg` driver adapter ([prisma.ts](file:///d:/MCA/personal-task-manager/backend/lib/prisma.ts)).

Apply database migrations and generate the Prisma Client:

```powershell
cd backend
npx prisma migrate deploy
npx prisma generate
```

To inspect PostgreSQL tables visually:
```powershell
cd backend
npx prisma studio
```

> **Troubleshooting DNS (`P1001` on cloud Postgres):** If your local router DNS fails to resolve cloud hostnames (e.g. Neon), set IPv4 DNS to `8.8.8.8` / `1.1.1.1`.

---

## 9. Authentication Setup

Authentication is powered by **Better Auth** ([auth.ts](file:///d:/MCA/personal-task-manager/backend/lib/auth.ts)) backed by PostgreSQL (`User`, `Session`, `Account`, `Verification` tables):
- **Email & Password:** Enabled with minimum password length `6`.
- **Session Lifetime:** `7 days` (`expiresIn: 604800`), sliding refresh every `24 hours` (`updateAge: 86400`).
- **Immediate Revocation & Expiration:** `cookieCache` is disabled so every authenticated request verifies `session.expiresAt` in PostgreSQL. Missing or expired sessions return `401` (`UNAUTHORIZED` or `SESSION_EXPIRED`), triggering automatic sign-out and redirect to `/auth` on mobile.
- **Expo Client:** Configured in [auth-client.ts](file:///d:/MCA/personal-task-manager/mobile/src/lib/auth-client.ts) using `@better-auth/expo` (`scheme: "mobile"`) and `expo-secure-store` on iOS/Android, and `credentials: "include"` on Web.

---

## 10. How to Run the Application

Open two terminals in the root directory (`personal-task-manager/`):

### Terminal 1 — Start Backend
```powershell
npm run dev:backend
```
Runs Next.js at `http://localhost:3000`.

### Terminal 2 — Start Mobile App
```powershell
npm run dev:mobile
```
Then choose a target:
- **Expo Go (Phone):** Scan the QR code (ensure phone and computer are on the same Wi-Fi network).
- **Web:** Press `w` (`http://localhost:8081`).
- **Android Emulator:** Press `a`.
- **iOS Simulator (macOS):** Press `i`.

---

## 11. Testing Instructions

### Backend Checks & Automated Tests
Note: `backend/tests/api-integration.test.ts` runs against a fresh `next start` build and a live PostgreSQL database defined in `backend/.env`.

```powershell
cd backend
npx tsc --noEmit
npm run lint
npm run build
npm test
```

What `npm test` verifies in `backend/`:
- Input validation unit tests (`normalizeStatus`, `validateCreateTask`, `validateUpdateTask`, `validateIdempotencyKey`).
- Live authentication flow (signup, session check, sign-out revocation, login, forced DB session expiration returning `401`).
- Cross-user task isolation (`GET`, `PATCH`, `DELETE` across two distinct users returning `403`).
- Concurrent `Idempotency-Key` duplicate prevention and `400`/`404` handling.

### Mobile Checks & Automated Tests

```powershell
cd mobile
npx tsc --noEmit
npx tsc -p tsconfig.test.json --noEmit
npx expo lint
npm test
```

What `npm test` verifies in `mobile/`:
- Per-user `AsyncStorage` draft isolation, restoration, and clearing.
- Per-user failed-save retry queue persistence and cleanup.
- Graceful handling of corrupted stored JSON.

---

## 12. Known Limitations

- **No Database Foreign Key on `Task.userId`:** Task ownership is enforced in API handlers via `session.user.id`, without a PostgreSQL foreign key to `user.id`, to preserve compatibility with any pre-auth test rows.
- **Idempotency Scope:** `Idempotency-Key` deduplication is implemented for task creation (`POST /api/tasks`), not `PATCH` updates.
- **No Email Delivery:** Email verification (`requireEmailVerification: false`) and password-reset emails are not enabled since no mail provider is configured.
- **Task Fields:** Tasks currently store `title`, `description`, and `status` (`PENDING`, `IN_PROGRESS`, `COMPLETED`) without separate priority or due-date columns.
- **Integration Test Prerequisite:** Running `backend` integration tests requires a reachable PostgreSQL instance in `backend/.env` and an up-to-date production build (`npm run build`).
>>>>>>> a664ef8 (Add project README)


app url : https://expo.dev/accounts/ruchi_singh_13/projects/personal-task-manager/builds/d5e7cf78-46c2-406e-8d53-14464b74709a
