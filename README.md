# BuscaTuNido API

REST API built with NestJS, Fastify, TypeScript and Prisma.

- MongoDB Atlas stores pensions and reviews using `prisma/schema.prisma`.
- PostgreSQL (Neon) stores users, universities, amenities, favorites, reports and proposals using `prisma/schema.sql.prisma`.
- Cloudflare R2 serves uploaded media through the S3-compatible adapter in `src/storage/`.

## Local development

Use Node.js 24 and pnpm 12.21.0. Copy `.env.example` to `.env` and configure `DATABASE_URL`, `SQL_DATABASE_URL`, `JWT_SECRET` and the storage and moderator settings for your environment. Set `PUBLIC_CORS_ORIGIN` to the frontend origin and `PUBLIC_JWT_EXPIRATION` to the desired token lifetime.

```bash
pnpm install --frozen-lockfile
pnpm run prisma:generate
pnpm run db:seed
pnpm start:dev
```

The API listens on port 4000 by default. Swagger runs at `/api/docs`. Use `pnpm run db:view` for MongoDB and `pnpm run db:view:sql` for PostgreSQL.

### Seed profiles

The seed replaces the configured MongoDB and PostgreSQL datasets. Use dedicated development or test databases and set `PUBLIC_STORAGE_BASE_URL` to the public base URL for the curated seed images.

| Profile | Listings | Landlords | Students | Reports | Proposals |
| --- | ---: | ---: | ---: | ---: | ---: |
| `base` | 400 | 290 | 400 | 48 | 32 |
| `variant` | 1,200 | 800 | 1,050 | 144 | 96 |

User counts include the two demo accounts. The optional moderator is configured separately through `PUBLIC_MODERATOR_EMAIL` and `MODERATOR_PASSWORD`.

```bash
pnpm run db:seed
pnpm run db:seed -- --scale=variant
```

The explicit flag takes precedence over `SEED_SCALE`. When both are absent, the seed uses `base`.

### Verification

```bash
pnpm run review
pnpm run test
pnpm run test:e2e
```

The E2E suite requires isolated test databases. Set `MONGODB_URI_TEST` and `SQL_DATABASE_URL_TEST` and configure the moderator credentials before running it.

## Deployment

The multi-stage `Dockerfile` targets Cloud Run. Set production values from `.env.example` through the deployment environment, including the Turnstile secret and Cloudflare R2 credentials. Use the API URL assigned to that deployment for `API_INTERNAL_URL` in the frontend. Swagger is served at `/api/docs` on the API host.

Run `just openapi` from the monorepo root whenever an endpoint or DTO changes.
