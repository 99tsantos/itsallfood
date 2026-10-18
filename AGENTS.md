# AGENTS.md

## Project at a glance

This repo is a lightweight full-stack app:

- Frontend: Expo React Native app at the repo root.
- Backend: Fastify API in backend/ with Prisma ORM and PostgreSQL.
- Data model: defined in backend/prisma/schema.prisma.
- Local workflow: run the Expo app and backend together using the root scripts, or start them separately.

## How to run it

Use the project scripts from the repo root:

- Frontend only: npm run start
- Backend only: npm --prefix backend run dev
- Full setup + DB generation: npm run db:setup
- Start both together: npm run start:all

The backend defaults to port 4000; the Expo dev server runs separately for mobile/web preview.

## Repo map

- app/: Expo Router routes and layouts
- app.json: Expo configuration
- backend/src/server.ts: API routes and validation
- backend/src/lib/prisma.ts: Prisma client singleton
- backend/prisma/schema.prisma: database schema and model definitions
- scripts/start-all.js: starts backend + Expo app together after DB init
- README.md: project overview and setup notes

## Working conventions for AI agents

- Keep changes small and easy to follow. This project is intentionally compact; avoid adding abstraction layers unless there is a real need.
- When working on frontend code, assume the engineer is comfortable with React Native and Expo basics. Focus on correctness, mobile-first UX, and clear state flow rather than repeating textbook explanations.
- When working on backend, database, or architecture questions, explain with simple, concrete reasoning. For example: a Prisma model is the table definition, a route is the API endpoint, and the server translates HTTP requests into database actions.
- If a schema change affects API behavior, update both the Prisma model and the route logic together.
- Keep route validation explicit. The backend already checks required fields and returns 400 responses for bad input; follow that pattern.
- Prefer the existing patterns in the repo over inventing new ones.

## Data and API expectations

- The backend is a JSON API built with Fastify.
- Prisma is the source of truth for database entities and relationships.
- Models in schema.prisma include Ingredient, PantryEntry, ShoppingList, ShoppingListEntry, Recipe, and RecipeIngredient.
- Route names and response shapes should stay consistent with the schema and existing server patterns.
- If you change the schema, use Prisma migrations:
  - For local development, create migrations with `npm --prefix backend run prisma:migrate`.
  - For deployment, apply committed migrations with `npm --prefix backend run prisma:deploy`.

## Practical guidance

- Start by reading the relevant file before making changes: App.tsx for frontend work, server routes for API work, and schema.prisma for database changes.
- For frontend work, prefer existing React Native patterns and keep screen logic easy to reason about.
- For backend work, keep request validation, Prisma queries, and response payloads obvious. Do not hide business logic in deeply nested callbacks.
- If there is uncertainty about a project behavior, verify it against the actual app structure before proposing a fix.

## Useful references

- [README.md](README.md)
- [backend/prisma/schema.prisma](backend/prisma/schema.prisma)
- [backend/src/server.ts](backend/src/server.ts)
- [app/](app/)
