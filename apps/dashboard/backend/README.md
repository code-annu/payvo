# Payvo Dashboard Backend

The Dashboard backend is an Express API for account authentication and profile management. It exposes JSON endpoints under `/api`, stores users, sessions, refresh tokens, and profiles in PostgreSQL through Prisma, and uses access-token middleware to protect account and logout operations.

## Contents

- [What the backend does](#what-the-backend-does)
- [Request and application flow](#request-and-application-flow)
- [Run locally](#run-locally)
- [Configuration](#configuration)
- [HTTP API](#http-api)
- [Data and persistence](#data-and-persistence)
- [Errors and validation](#errors-and-validation)
- [Source layout](#source-layout)
- [Tests](#tests)
- [Current boundaries](#current-boundaries)

## What the backend does

The backend currently provides:

- Account signup and login using email and password.
- Short-lived signed access tokens and rotating opaque refresh tokens.
- Session creation, refresh-token rotation, and logout revocation.
- An authenticated `/me` endpoint for the current user's email information.
- Creation, retrieval, and update of a user's profile.
- Account deletion that revokes every session and refresh token, marks the user deleted, and permanently removes the profile in one database transaction.

The HTTP process is started by `src/server.ts`. `src/app.ts` constructs the Express application, installs shared middleware, resolves the feature routers from the Inversify container, mounts them, and adds the final error handler.

## Request and application flow

```mermaid
flowchart TD
  Client[Client] --> Express[Express app]
  Express --> Common[JSON, URL encoded, cookie parsing, CORS]
  Common --> Router[Auth or Account router]
  Router --> Validation[Zod request validation when configured]
  Router --> Authentication[Bearer access-token middleware when required]
  Validation --> Handler[Controller handler]
  Authentication --> Handler
  Handler --> Workflow[Auth service or account service/use case]
  Workflow --> Persistence[Repositories and auth contracts]
  Persistence --> Prisma[Prisma client]
  Prisma --> PostgreSQL[(PostgreSQL)]
  Handler --> ErrorHandler[Shared error handler]
```

`catchAsync` forwards rejected controller promises to the Express error handler. Validation middleware parses configured request sections before the controller runs. The authentication middleware verifies the bearer JWT, then confirms that its user still exists and has not been soft deleted. Controllers shape the HTTP response; business operations live in services and use cases, while repositories perform database access.

Inversify bindings are loaded from `src/core/di/container.ts`. `src/app.ts` mounts `AuthRouter` at `/api/auth` and `AccountRouter` at `/api/account`.

## Run locally

Install workspace dependencies from the repository root and make sure PostgreSQL is running with a database URL available. The workspace Docker Compose configuration can start the local PostgreSQL service:

```bash
docker compose up -d postgres
```

From the repository root, start the dashboard backend in watch mode:

```bash
pnpm --filter @payvo/dashboard-backend dev
```

The server uses `PORT` and `HOST`; defaults are `3000` and `0.0.0.0`. The startup log prints the selected address. Build the package with:

```bash
pnpm --filter @payvo/dashboard-backend build
```

The database package owns Prisma schema and migration commands. For the test database, the backend integration-test script applies migrations before running Vitest.

## Configuration

Configuration packages read and validate environment variables when imported. Provide the variables through the process environment or a local dotenv file; do not commit secrets.

| Variable | Purpose | Required/default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string used by `@payvo/database` | Required |
| `ACCESS_TOKEN_SECRET` | HS256 access-token signing and verification secret | Required; non-empty |
| `ACCESS_TOKEN_EXPIRY_MINUTES` | Access-token lifetime | Required; positive integer |
| `SESSION_EXPIRY_DAYS` | Session lifetime and refresh-cookie max age | Optional; defaults to `30` |
| `PORT` | HTTP listening port | Optional; defaults to `3000` |
| `HOST` | HTTP listening host | Optional; defaults to `0.0.0.0` |
| `NODE_ENV` | Runtime mode used for cookie options | Used by server configuration; production behavior applies when set to `production` |

Example values (use a generated secret locally):

```dotenv
DATABASE_URL=postgresql://payvo:payvo@localhost:5432/payvo_db
ACCESS_TOKEN_SECRET=<long-random-secret>
ACCESS_TOKEN_EXPIRY_MINUTES=15
SESSION_EXPIRY_DAYS=30
PORT=3000
HOST=0.0.0.0
NODE_ENV=development
```

## HTTP API

Successful responses use the shared success envelope. Errors use the shared error envelope. JSON endpoints expect `Content-Type: application/json` when sending a body.

### Authentication: `/api/auth`

| Method | Path | Authentication | Behavior |
|---|---|---|---|
| `POST` | `/signup` | None | Creates a user and session; returns an access token and sets a refresh-token cookie. |
| `POST` | `/login` | None | Verifies credentials, creates a session, and returns an access token and refresh-token cookie. |
| `POST` | `/rotate-token` | Refresh-token cookie | Revokes the presented refresh token and issues a replacement cookie and access token. |
| `POST` | `/logout` | Bearer access token | Revokes the current session and its refresh tokens, clears the refresh-token cookie, and returns empty data. |
| `GET` | `/me` | Bearer access token | Returns the authenticated user's email and email-verification timestamp. |

Signup and login accept strict JSON objects with `email` and `password`. Unknown fields are rejected. Signup and login return `201` and `200`, respectively; token rotation and logout return `200`.

### Account and profile: `/api/account`

All account routes require `Authorization: Bearer <access-token>`.

| Method | Path | Behavior |
|---|---|---|
| `POST` | `/profile` | Creates a profile for the authenticated user; returns `201`. |
| `GET` | `/profile` | Returns the authenticated user's profile; returns `404 PROFILE_NOT_FOUND` if absent. |
| `PATCH` | `/profile` | Updates one or more profile fields; an empty update is rejected. |
| `DELETE` | `/` | Deletes the authenticated user's account and clears the refresh-token cookie. |

Profile creation requires `fullname`, `preferredLanguageCode`, `preferredCurrencyCode`, and `theme`. `phoneNumber`, `companyName`, and `profilePictureUrl` may be omitted or set to `null`. Language and currency codes must refer to records present in the database. The update request accepts a non-empty subset of the same fields.

Account deletion requires an existing profile. If the profile is missing, the endpoint returns `404 PROFILE_NOT_FOUND` and leaves the user's sessions and account state unchanged. On success, it revokes the user's sessions and refresh tokens, sets `users.deleted_at`, and hard deletes the profile as one atomic transaction. The timestamp used for session/token revocation and user deletion is shared. User and session records remain available for historical/reference purposes.

The refresh-token cookie is named `refreshToken` and scoped to `/api/auth`. Its lifetime follows `SESSION_EXPIRY_DAYS`. In production it is `HttpOnly`, `Secure`, and `SameSite=Strict`; in other environments the current implementation uses `SameSite=Lax` and does not set `HttpOnly` or `Secure`. Logout and account deletion clear the cookie using the same path.

Example signup request:

```http
POST /api/auth/signup
Content-Type: application/json

{"email":"person@example.com","password":"example-password"}
```

Example successful response body:

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "accessToken": "<signed-jwt>",
    "expiresAt": "<ISO date>"
  }
}
```

## Data and persistence

The database package defines the Prisma schema and exports the Prisma client, `dbTransaction`, and transaction-client type. The dashboard backend's repositories use that client for persistence.

| Model | Role in this backend |
|---|---|
| `User` | Login identity, password hash, email verification state, and soft-deletion timestamp. |
| `UserSession` | User-linked session with client metadata, expiry, and revocation timestamp. |
| `RefreshToken` | SHA-256 digest of an opaque refresh token, linked to a session and revocable independently. |
| `UserProfile` | User profile details, language/currency preferences, theme, and contact fields. |
| `SupportedLanguage` | Language options referenced by profiles. |
| `SupportedCurrency` | Currency options referenced by profiles. |

Signup and login create user/session/token data transactionally. Refresh rotation reads and revokes the presented token and writes the next token in one transaction. Account deletion performs the profile-existence check and all revocation/deletion writes in one transaction. Repositories receive the transaction client for operations that must share that transaction.

Passwords are hashed with Argon2id through `@payvo/shared/auth`. Refresh tokens are random opaque values; only their SHA-256 hashes are stored. Access tokens are HS256 JWTs containing the user ID (`sub`) and session ID (`sid`).

## Errors and validation

The shared error middleware serializes known `AppError` instances with their status, code, message, and optional details. Unknown errors return HTTP `500` with code `INTERNAL_SERVER`. Zod validation errors return HTTP `400` with code `BAD_REQUEST` and field details.

Common auth errors include `EMAIL_ALREADY_EXISTS` (`409`), `INVALID_CREDENTIALS`, `INVALID_ACCESS_TOKEN`, `MISSING_ACCESS_TOKEN`, `INVALID_REFRESH_TOKEN`, `REVOKED_REFRESH_TOKEN`, `REVOKED_SESSION`, and `EXPIRED_SESSION` (`401`). Account errors include `PROFILE_ALREADY_EXISTS` (`409`) and `PROFILE_NOT_FOUND` (`404`).

## Source layout

```text
src/
├── app.ts                         # Express setup and /api route mounting
├── server.ts                      # HTTP listener and signal shutdown
├── core/
│   ├── cookie/                    # Refresh-token cookie settings and helpers
│   ├── di/                        # Inversify container and module loading
│   ├── handler/                   # Async controller error forwarding
│   ├── middleware/                # Authentication, validation, global errors
│   └── util/                      # Request client metadata extraction
└── modules/
    ├── auth/                      # Signup, login, token rotation, logout, /me
    └── account/                   # Profile operations and account deletion
```

Each feature has its router and controller. Auth orchestration is in `AuthService`; profile operations are in `AccountService`; deletion is a dedicated `DeleteAccountUsecase` because it coordinates auth and account persistence atomically. The auth contracts expose the user deletion and user-session revocation operations needed by that use case.

## Tests

Run commands from the repository root:

```bash
pnpm --filter @payvo/dashboard-backend test:unit
pnpm --filter @payvo/dashboard-backend test:integration
```

Unit tests use Vitest and cover service/use-case behavior. Integration tests use the Express app and a PostgreSQL test database. The integration script runs the database package's test migration command and then runs Vitest with `apps/dashboard/backend/.env.test`; the test database must be reachable and disposable because test setup clears its tables.

Integration coverage includes auth routes, session and refresh-token behavior, profile routes, and account deletion. The account-deletion tests verify soft deletion of the user, hard deletion of the profile, revocation of active records, handling of already revoked records, missing-profile behavior, authentication, and cookie clearing. Logout integration tests also verify cookie clearing.

## Current boundaries

- Email verification and password reset flows are not implemented. `/me` only reports `emailVerifiedAt`.
- There is no MFA, rate limiting, profile/session listing, or endpoint to revoke a chosen session.
- Authentication middleware checks JWT validity and active user existence, but it does not query the session on each request. An access token may therefore remain accepted until its JWT expiry after logout or session revocation. Refresh rotation does check session revocation and expiry.
- Signup performs an active-email lookup inside a transaction. The database's active-email uniqueness constraint remains the final protection against concurrent duplicate signups.
- CORS currently uses Express's default `cors()` configuration; this backend does not define an application-specific origin allowlist here.
