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

The app entry is in `App.tsx`, and the Expo config is in `app.json`.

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
- One-off data migration (brings the DB to the current schema: `Supermarket`
  table + `supermarketId` FK, drops legacy `Ingredient.category`):
  `npm --prefix backend run prisma:migrate-supermarkets`
  Run it from the Render shell with prod env (or locally with prod
  `DATABASE_URL`). It is idempotent and aborts instead of dropping unmapped
  price rows — fix the reported rows, then re-run.
- After env changes: Manual Deploy → Clear build cache.
