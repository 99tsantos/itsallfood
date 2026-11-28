# ItsAllFood

This project has been refactored to a clean Expo React Native app. The old Next.js and Flutter frontend scaffolding has been removed so the app runs as a native/mobile-first React Native project.

## Getting started

```bash
npm install
npm run start
```

Useful scripts:

```bash
npm run android
npm run ios
npm run web
npm run dev:be
npm run db:setup
npm run start:all
```

The app uses Expo Router; its routes are in `app/`, and the Expo config is in
`app.json`.

## Auth

The app uses Supabase Auth (email/password today). The API verifies the
Supabase access token on every request and scopes all data to its `userId`.

In the Supabase dashboard, disable **Confirm email** (Authentication →
Sign In / Providers → Email). Sign-up expects a session to start immediately;
the app has no email-confirmation flow.

Set these in both places:

- Expo: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (the
  publishable/anon key). They are baked at build time, so set them in Vercel
  and as EAS secrets for production.
- Backend: `SUPABASE_URL` (same project URL). Tokens are verified with the
  project JWKS. Older projects that still use the shared HS256 JWT secret can
  set `SUPABASE_JWT_SECRET` instead.

## Env

Copy `.env.example` to `.env` for Expo and `backend/.env.example` to
`backend/.env` for the API. If those files already exist, update them by hand:
the old `EXPO_PUBLIC_API_KEY` / `API_KEY` entries are gone and replaced by the
Supabase values above.

`CORS_ORIGIN` is an exact-match list; `exp://` origins are dev-only.

## Backend deploys (Render)

Dashboard service settings (repo has no `render.yaml`, so these live on Render):

- Build Command: `npm --prefix backend install && npm --prefix backend run prisma:deploy && npm --prefix backend run build`
- Start Command: `npm --prefix backend run start`
- Env (never in git): `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`,
  `CORS_ORIGIN`, `NODE_ENV=production`. (`SHADOW_DATABASE_URL` is local-only;
  `SUPABASE_JWT_SECRET` is only needed for legacy HS256 projects.)
- `CORS_ORIGIN` is the exact prod web origin, e.g.
  `https://itsallfood.vercel.app`. No `localhost`, no `exp://`.
- Database changes are tracked in `backend/prisma/migrations` and are applied
  by `prisma:deploy` during this build. Back up production before applying
  migrations, and resolve any migration error before deploying the new app
  version. For databases created before Prisma migration tracking was adopted,
  verify their schema and `_prisma_migrations` history before deploying; do not
  apply the historical migrations blindly.
- `20261020000000_add_user_scoping` truncates every existing table so rows can be
  re-owned by a Supabase user. It runs once per database, on the first deploy
  after it is merged: only deploy it when a full production reset is intended.
- After env changes: Manual Deploy → Clear build cache.

## Test data

The optional Prisma seed creates a PT-PT test dataset for one Supabase user.
It adds 50 ingredients, sample recipes, pantry entries, up to three items in
the current shopping list, synthetic EUR price observations over the prior 30
days, and expenses for the charts. Prices are illustrative, not live
supermarket quotations.

Preview the dataset without connecting to a database:

```bash
npm --prefix backend run prisma:seed -- --user-id 91ea197c-db01-469d-942a-4ec015087da1 --dry-run
```

Run it against a local database configured in `backend/.env`:

```bash
npm --prefix backend run prisma:seed -- --user-id 91ea197c-db01-469d-942a-4ec015087da1
```

For a non-local development database, first confirm `DATABASE_URL` and add
`--allow-remote`. For production, also set `NODE_ENV=production` and pass
`--allow-production`. Both flags are required for a production database.

The seed is not part of migrations or deployment. Re-running it refreshes only
its own generated records; other account data is left untouched. To seed a
production database, use only the dedicated test account.
