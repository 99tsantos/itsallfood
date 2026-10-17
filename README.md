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

## Env

Copy `.env.example` to `.env` for Expo and `backend/.env.example` to
`backend/.env` for the API. Local placeholder keys must match
(`EXPO_PUBLIC_API_KEY` = backend `API_KEY`).

Prod keys are never committed: backend uses Render `API_KEY`, Expo uses the
EAS secret `EXPO_PUBLIC_API_KEY` (already created). `CORS_ORIGIN` is an
exact-match list; `exp://` origins are dev-only. Rotating the API key means
updating Render + EAS and rebuilding the production profile.

## Backend deploys (Render)

Dashboard service settings (repo has no `render.yaml`, so these live on Render):

- Build Command: `npm --prefix backend install && npm --prefix backend run prisma:deploy && npm --prefix backend run build`
- Start Command: `npm --prefix backend run start`
- Env (never in git): `DATABASE_URL`, `DIRECT_URL`, `API_KEY`, `CORS_ORIGIN`,
  `NODE_ENV=production`. (`SHADOW_DATABASE_URL` is local-only.)
- `CORS_ORIGIN` is the exact prod web origin, e.g.
  `https://itsallfood.vercel.app`. No `localhost`, no `exp://`.
- Database changes are tracked in `backend/prisma/migrations` and are applied
  by `prisma:deploy` during this build. Back up production before applying
  migrations, and resolve any migration error before deploying the new app
  version. For databases created before Prisma migration tracking was adopted,
  verify their schema and `_prisma_migrations` history before deploying; do not
  apply the historical migrations blindly.
- After env changes: Manual Deploy → Clear build cache.
