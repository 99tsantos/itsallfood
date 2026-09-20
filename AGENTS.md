<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md

## Project at a glance

This repo is a lightweight full-stack app:

- Frontend: Next.js 16 with the App Router in the root app/ directory.
- Backend: Fastify API in backend/ with Prisma ORM and SQLite.
- Data model: defined in backend/prisma/schema.prisma.
- Local workflow: run frontend and backend together using the root scripts, or start them separately.

## How to run it

Use the project scripts from the repo root:

- Frontend only: npm run dev
- Backend only: npm --prefix backend run dev
- Full setup + DB generation: npm run db:setup
- Start both together: npm run start:all

The backend defaults to port 4000 and the frontend to port 3000.

## Repo map

- app/: frontend UI and App Router pages
- backend/src/server.ts: API routes and validation
- backend/src/lib/prisma.ts: Prisma client singleton
- backend/prisma/schema.prisma: database schema and model definitions
- scripts/start-all.js: starts backend + frontend together after DB init
- README.md: general project overview and Next.js defaults

## Working conventions for AI agents

- Keep changes small and easy to follow. This project is intentionally compact; avoid adding abstraction layers unless there is a real need.
- When working on frontend code, assume the engineer is comfortable with React and Next.js basics. Focus on correctness, accessibility, sensible state flow, and app-router conventions rather than repeating textbook explanations.
- When working on backend, database, or architecture questions, explain with simple, concrete reasoning. For example: a Prisma model is the table definition, a route is the API endpoint, and the server just translates HTTP requests into database actions.
- If a schema change affects API behavior, update both the Prisma model and the route logic together.
- Keep route validation explicit. The backend already checks required fields and returns 400 responses for bad input; follow that pattern.
- Prefer the existing patterns in the repo over inventing new ones.

## Data and API expectations

- The backend is a JSON API built with Fastify.
- Prisma is the source of truth for database entities and relationships.
- Models in schema.prisma include Item, PantryEntry, ShoppingList, ShoppingListEntry, Recipe, and RecipeIngredient.
- Route names and response shapes should stay consistent with the schema and existing server patterns.
- If you change the schema, regenerate the client and push the schema before testing:
  - npm --prefix backend run prisma:generate
  - npm --prefix backend run prisma:push

## Practical guidance

- Start by reading the relevant file before making changes: app pages for frontend work, server routes for API work, and schema.prisma for database changes.
- For frontend work, prefer existing UI patterns and keep page logic easy to reason about.
- For backend work, keep request validation, Prisma queries, and response payloads obvious. Do not hide business logic in deeply nested callbacks.
- If there is uncertainty about a project behavior, verify it against the actual app structure before proposing a fix.

## Useful references

- [README.md](README.md)
- [backend/prisma/schema.prisma](backend/prisma/schema.prisma)
- [backend/src/server.ts](backend/src/server.ts)
- [app/page.tsx](app/page.tsx)
