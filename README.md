# Payvo

Payvo is a TypeScript monorepo for the Payvo payment platform. The implemented application in this repository is the Dashboard backend: an Express API for user authentication, session management, account profiles, account deletion, merchant management, and merchant API key management. Shared workspace packages provide configuration, common schemas and auth helpers, API key credential utilities, and PostgreSQL persistence through Prisma.

## Contents

- [Project overview](#project-overview)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment variables](#environment-variables)
- [Database setup and migrations](#database-setup-and-migrations)
- [Run locally](#run-locally)
- [Authentication overview](#authentication-overview)
- [API documentation](#api-documentation)
- [Testing](#testing)
- [Build and deployment](#build-and-deployment)

## Project overview

The repository is organized as a pnpm workspace. The Dashboard backend currently exposes APIs for:

- Signing up, logging in, rotating refresh tokens, logging out, and reading the authenticated user.
- Creating, reading, and updating an account profile with name, phone, company, profile image, preferred language, and theme settings.
- Deleting an account by revoking its sessions and refresh tokens, soft deleting its user record, and hard deleting its profile in one transaction.
- Creating merchants, listing and retrieving the authenticated user's merchants, and closing or reactivating them.
- Generating, listing, retrieving, rotating, and revoking API keys for active merchants owned by the authenticated user.

The workspace packages keep configuration, shared validation and authentication logic, and database access reusable across applications. More application modules can be added under `apps/` as the platform grows.

## Technology stack

| Area | Technology |
|---|---|
| Language and runtime | TypeScript, Node.js (ES modules) |
| Workspace and package manager | pnpm workspaces (`pnpm@12.28.0`) |
| HTTP API | Express 5 |
| Dependency injection | Inversify |
| Validation | Zod |
| Database | PostgreSQL 17, Prisma ORM 7, `pg` adapter |
| Authentication | HS256 JWTs with `jose`, Argon2id password hashing, opaque refresh tokens |
| Tests | Vitest, Supertest |
| Local database | Docker Compose |

## Architecture

The app entry point configures Express middleware, mounts feature routers, and installs a shared error handler. A route can validate input and authenticate a request before its controller calls a service or use case. Repositories and auth contracts perform database work. `dbTransaction` wraps multi-step writes that must commit or roll back together.

```mermaid
flowchart LR
  Client[Dashboard client] --> App[Express app]
  App --> Shared[JSON, cookie, URL encoded, and CORS middleware]
  Shared --> Routes[Feature routers]
  Routes --> Validate[Zod validation]
  Routes --> Auth[Bearer JWT authentication]
  Validate --> Controller[Controllers]
  Auth --> Controller
  Controller --> Workflow[Services and use cases]
  Workflow --> Data[Repositories and auth contracts]
  Data --> Tx[Prisma client / dbTransaction]
  Tx --> DB[(PostgreSQL)]
  Controller --> Errors[Shared error handler]
```

The router, controller, and feature classes are bound in Inversify modules. The application loads those modules in `src/core/di/container.ts`.

## Project structure

```text
.
├── apps/
│   └── dashboard/
│       └── backend/
│           ├── src/
│           │   ├── core/                 # DI, cookies, middleware, helpers
│           │   ├── modules/
│           │   │   ├── auth/             # Signup, login, sessions, tokens, /me
│           │   │   ├── account/          # Profiles and account deletion
│           │   │   ├── merchant/         # Merchant lifecycle and ownership
│           │   │   └── api-key/          # Merchant API key lifecycle
│           │   ├── app.ts                # Express app and route mounting
│           │   └── server.ts             # HTTP listener and shutdown handling
│           └── test/                     # Integration tests and test helpers
├── packages/
│   ├── config/                           # Validated server, auth, and DB config
│   ├── database/                         # Prisma schema, migrations, client
│   └── shared/                           # Auth, schemas, errors, HTTP responses
├── docker-compose.yaml                  # Local PostgreSQL service
├── pnpm-workspace.yaml
└── package.json
```

Feature modules generally keep routes, endpoint controllers, schemas, errors, and orchestration together. The auth, account, merchant, and API key modules share the core authentication middleware and database package. API key operations are scoped to active merchants owned by the authenticated user.

## Prerequisites

- Node.js supported by the workspace dependencies.
- pnpm `12.28.0` (the version declared in the root `package.json`).
- Docker with Docker Compose, or another PostgreSQL 17 instance.

## Installation

From the repository root:

```bash
pnpm install
```

The root package declares the workspace package manager version. If you use Corepack, enable it before running `pnpm install`.

## Environment variables

Configuration is validated by `@payvo/config` when the app starts or Prisma CLI loads its config. Keep local environment files out of source control and use different databases for development and tests.

### Root `.env` for Docker Compose

Compose reads the root `.env` file to configure the local PostgreSQL container. Set:

```dotenv
POSTGRES_USER=payvo
POSTGRES_PASSWORD=replace-with-a-local-password
POSTGRES_PORT=5432
POSTGRES_DB=payvo_db
```

`POSTGRES_DB` is passed through the Compose `env_file`; PostgreSQL uses it as the initial database name when set. The `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_PORT` values are also used in the Compose service configuration.

### Backend `.env`

Create `apps/dashboard/backend/.env` for local server startup:

```dotenv
DATABASE_URL=postgresql://payvo:replace-with-a-local-password@localhost:5432/payvo_db
ACCESS_TOKEN_SECRET=replace-with-a-long-random-secret
ACCESS_TOKEN_EXPIRY_MINUTES=15
SESSION_EXPIRY_DAYS=30
PORT=3000
HOST=0.0.0.0
NODE_ENV=development
```

### Database package `.env`

Create `packages/database/.env` with a `DATABASE_URL` for Prisma generation and migration commands:

```dotenv
DATABASE_URL=postgresql://payvo:replace-with-a-local-password@localhost:5432/payvo_db
```

| Variable | Used by | Purpose and default |
|---|---|---|
| `DATABASE_URL` | Database package and backend | PostgreSQL connection URL; required. |
| `ACCESS_TOKEN_SECRET` | Backend | HS256 JWT signing/verification secret; required and non-empty. |
| `ACCESS_TOKEN_EXPIRY_MINUTES` | Backend | Access-token lifetime; required positive integer. |
| `SESSION_EXPIRY_DAYS` | Backend | Session and refresh-cookie lifetime; defaults to `30`. |
| `PORT` | Backend server | HTTP port; defaults to `3000`. |
| `HOST` | Backend server | Listen address; defaults to `0.0.0.0`. |
| `NODE_ENV` | Backend server/cookie helper | `development`, `test`, or `production`; defaults to `development`. Production enables secure, HTTP-only, strict same-site refresh cookies. |
| `POSTGRES_USER` | Docker Compose | Initial PostgreSQL user. |
| `POSTGRES_PASSWORD` | Docker Compose | Initial PostgreSQL password. |
| `POSTGRES_PORT` | Docker Compose | Host port mapped to PostgreSQL's `5432`. |
| `POSTGRES_DB` | PostgreSQL container | Optional initial database name. |

Integration tests load `apps/dashboard/backend/.env.test`. The database migration test script separately loads `packages/database/.env.test`; both must point to the same dedicated test database.

## Database setup and migrations

Start the local PostgreSQL service from the repository root:

```bash
docker compose up -d payvo-postgres
```

Generate the Prisma client and apply checked-in migrations to the development database:

```bash
pnpm --filter @payvo/database db:generate
pnpm --filter @payvo/database exec prisma migrate deploy
```

The database Prisma config reads `packages/database/.env`. For a schema change during development, create a migration with:

```bash
pnpm --filter @payvo/database db:migrate:dev describe_the_change
```

Review and commit the resulting migration under `packages/database/prisma/migrations/`. The database package's [README](packages/database/README.md) has additional Prisma workflow details.

## Run locally

After setting the backend and database environment files and applying migrations, start the API from the repository root:

```bash
pnpm --filter @payvo/dashboard-backend dev
```

The default address is `http://0.0.0.0:3000`. The app mounts the authentication API at `/api/auth`, the account API at `/api/account`, and merchant and API key APIs at `/api/merchants`.

## Authentication overview

Signup and login verify email/password input, hash passwords with Argon2id, create a user session, and return a signed access JWT. The opaque refresh token is stored in a cookie; the database stores only its SHA-256 digest. Refresh-token rotation checks the token, session expiry, and revocation state, then replaces the token within a transaction.

Protected requests send `Authorization: Bearer <access-token>`. Middleware verifies the token and confirms that its user is still active. Logout revokes the token's session and refresh tokens. Account deletion revokes every session and refresh token for the user and soft deletes the user. Access tokens are not checked against session state on every request, so they can remain usable until their JWT expiry after logout; refresh-token rotation rejects revoked sessions.

## API documentation

The endpoint contract lives in [`docs/api/openapi.yaml`](docs/api/openapi.yaml). It documents request bodies, authentication, cookies and response headers, success bodies, status codes, and endpoint errors. The `Auth`, `Account`, `Merchant`, and `ApiKey` tags group operations by backend module. Shared response and schema definitions live under `components` in the same file; split them into referenced files if the API grows enough to make the spec difficult to navigate.

Two viewer pages load the same OpenAPI contract:

- [Swagger UI](docs/api/swagger.html) lets developers browse operations and try requests.
- [Redoc](docs/api/redoc.html) presents the contract as a readable reference.
- [API docs landing page](docs/api/index.html) links to both views and the YAML source.

To view them locally, run this from the repository root:

```bash
pnpm docs:api
```

Open `http://127.0.0.1:8080/`. This command uses the Node.js runtime already required by the project and serves only the static files in `docs/api`; it adds no package dependency. Set `DOCS_PORT` to use another port. The viewer JavaScript and CSS load from public CDNs, so a network connection is needed to render the pages. The OpenAPI YAML remains the API contract; the viewers only display it.

### What OpenAPI, Swagger UI, and Redoc do

**OpenAPI** is a specification format for describing an HTTP API in a machine-readable document. For example, the signup operation states that `POST /api/auth/signup` accepts JSON with `email` and `password`, can return `201` with an access token and a `Set-Cookie` refresh token, and can return `400`, `409`, or `500` errors. This YAML file is the contract developers and tools can read.

**Swagger UI** is a web application that reads an OpenAPI document and renders interactive documentation. Developers can inspect headers and schemas, enter a bearer token or request values, and send a request to a configured server. The current viewer targets local development; don't expose interactive production calls unless the server, CORS, and authentication setup are intended for that use.

**Redoc** also reads OpenAPI, but focuses on a polished, navigable reference page. Teams often use Swagger UI while developing or debugging and Redoc for a clean reference for consumers. They do not define the API and do not replace its OpenAPI source: both render the same contract.

The current spec is kept in one file to make review and validation simple. Its `paths` group operations by module, and reusable schemas, responses, headers, and security schemes are centralized under `components`. If it grows, move each module's paths and shared schemas into separate YAML files and reference them from the root OpenAPI file with `$ref`. Keep the spec updated with route and schema changes; validate or bundle it in CI before publication.

### API overview

| Method | Path | Auth | Success |
|---|---|---|---|
| `POST` | `/api/auth/signup` | None | `201`; access token in JSON and refresh token cookie. |
| `POST` | `/api/auth/login` | None | `200`; access token in JSON and refresh token cookie. |
| `POST` | `/api/auth/rotate-token` | Refresh token cookie | `200`; new access token and refresh token cookie. |
| `POST` | `/api/auth/logout` | Bearer access token | `200`; session revoked and refresh cookie cleared. |
| `GET` | `/api/auth/me` | Bearer access token | `200`; current user's email and verification timestamp. |
| `POST` | `/api/account/profile` | Bearer access token | `201`; created profile. |
| `GET` | `/api/account/profile` | Bearer access token | `200`; current user's profile. |
| `PATCH` | `/api/account/profile` | Bearer access token | `200`; updated profile. |
| `DELETE` | `/api/account` | Bearer access token | `200`; account deleted and refresh cookie cleared. |
| `POST` | `/api/merchants` | Bearer access token | `201`; creates an active merchant owned by the current user. |
| `GET` | `/api/merchants` | Bearer access token | `200`; current user's merchants. |
| `GET` | `/api/merchants/:merchantId` | Bearer access token | `200`; owned merchant; `merchantId` is the merchant UUID `id`. |
| `PATCH` | `/api/merchants/:merchantId/close` | Bearer access token | `200`; closes an active owned merchant. |
| `PATCH` | `/api/merchants/:merchantId/activate` | Bearer access token | `200`; reactivates a closed owned merchant. |
| `POST` | `/api/merchants/:merchantId/api-keys` | Bearer access token | `201`; generates an active key. The secret is returned only on generation. |
| `GET` | `/api/merchants/:merchantId/api-keys` | Bearer access token | `200`; lists key metadata without secrets. |
| `GET` | `/api/merchants/:merchantId/api-keys/active` | Bearer access token | `200`; returns active key metadata without its secret. |
| `POST` | `/api/merchants/:merchantId/api-keys/rotate` | Bearer access token | `201`; generates a replacement key and applies the selected old-key strategy. |
| `DELETE` | `/api/merchants/:merchantId/api-keys/:apiKeyId` | Bearer access token | `200`; revokes an active or grace-period key. |

API key secrets are returned only when a key is generated or rotated; the database stores a hash, and later list, active-key, and revoke responses expose `keySecret: null`. Rotation accepts `IMMEDIATELY` or `24_HOURS`; the latter places the old key into a 24-hour grace period. API key endpoints require an active merchant and return `MERCHANT_NOT_FOUND` when the merchant is missing, closed, or not owned by the caller.

Merchant responses contain both `id` and `mid`. Use `id` (UUID) for Dashboard resource URLs and database relationships. `mid` is Payvo's merchant-facing business identifier for payment-facing APIs, transactions, and operational references; it is not an authorization credential. Every merchant operation is scoped to the authenticated owner. Closing an already closed merchant or activating a merchant that is not closed returns `409 MERCHANT_STATUS_CONFLICT`.

## Testing

Run tests from the repository root:

```bash
pnpm --filter @payvo/dashboard-backend test:unit
pnpm --filter @payvo/dashboard-backend test:integration
```

Unit tests use Vitest and mock external persistence where appropriate. Integration tests use Supertest against the Express app and PostgreSQL. The integration command applies test migrations and loads the backend `.env.test`; test setup clears database tables, so use a dedicated disposable database. Current integration coverage includes signup, login, refresh rotation, logout, `/me`, profile operations, account deletion, merchant lifecycle operations, and API key generation, listing, active-key lookup, rotation, and revocation.

## Build and deployment

Build the reusable workspace packages and Dashboard backend:

```bash
pnpm build:packages
pnpm --filter @payvo/dashboard-backend build
pnpm exec tsc-alias -p apps/dashboard/backend/tsconfig.json
```

The alias rewrite step resolves the backend's `@/` imports in compiled output. Apply migrations to the target database with `prisma migrate deploy` before starting the new version. A deployment environment needs the built workspace packages, backend `dist` output, production environment variables, and network access to PostgreSQL. Start the compiled server with:

```bash
node apps/dashboard/backend/dist/server.js
```

The repository currently defines Docker Compose for local PostgreSQL only; it does not include a backend container image or a deployment pipeline. Configure the chosen hosting platform to run the build steps, apply migrations as a release step, and keep `ACCESS_TOKEN_SECRET` and database credentials in the platform's secret store.
