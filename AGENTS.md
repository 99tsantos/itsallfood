# AGENTS.md

## Project at a glance

This repo is a lightweight full-stack app:

- Frontend: Expo React Native app (Expo Router) at the repo root.
- Backend: Fastify API in backend/ with Prisma ORM and PostgreSQL.
- Auth: Supabase Auth; the API verifies the access token and scopes every query by `userId`.
- Data model: defined in backend/prisma/schema.prisma.
- Local workflow: run the Expo app and backend together using the root scripts, or start them separately.

## How to run it

Use the project scripts from the repo root:

- Frontend only: npm run start
- Backend only: npm --prefix backend run dev
- Full setup + DB generation: npm run db:setup
- Start both together: npm run start:all
- Lint/format: npm run check (Biome)

The backend defaults to port 4000; the Expo dev server runs separately for mobile/web preview.

## Repo map

- app/: Expo Router routes and layouts. `app/_layout.tsx` holds the session, query client and language context; `app/(tabs)/_layout.tsx` is the custom bottom nav. Route files stay thin and render a screen.
- screens/: screen bodies
- components/: shared UI
- apis/: fetch functions + response types per resource; `apis/client.ts` is the shared `request()` wrapper (auth header, timeout, `ApiError`)
- hooks/queries/: TanStack Query hooks per resource
- lib/: pure helpers (money, units, price history, name normalization, toast)
- i18n/: en / es / pt dictionaries
- theme/tokens.ts: design tokens (Herb & beet: colors, fonts, text styles, spacing, radii, sizes)
- backend/src/server.ts: plugins, auth hook, error handler, route registration
- backend/src/routes/: one file per resource
- backend/src/lib/: shared backend logic (prices, units, validation, recipe import)
- backend/prisma/schema.prisma: database schema and model definitions
- scripts/start-all.js: starts backend + Expo app together after DB init
- docs/TODO.md: open work, grouped by kind (features, bugs, refactors, tooling, device test pass, parked)
- docs/DECISIONS.md: settled rules and why; check it before inventing a new approach

## Working conventions for AI agents

- Keep changes small and easy to follow. This project is intentionally compact; avoid adding abstraction layers unless there is a real need.
- When working on frontend code, assume the engineer is comfortable with React Native and Expo basics. Focus on correctness, mobile-first UX, and clear state flow rather than repeating textbook explanations.
- When working on backend, database, or architecture questions, explain with simple, concrete reasoning. For example: a Prisma model is the table definition, a route is the API endpoint, and the server translates HTTP requests into database actions.
- If a schema change affects API behavior, update both the Prisma model and the route logic together.
- Keep route validation explicit. The backend already checks required fields and returns 400 responses for bad input; follow that pattern.
- Prefer the existing patterns in the repo over inventing new ones.

## Frontend conventions

- HTTP and data-fetch logic lives in the matching file under apis/, exposed to screens through a hook in hooks/queries/. No ad hoc `fetch` in screens or components, and no duplicated request logic.
- Colors, text styles, spacing and radii come from theme/tokens.ts. If a new value is needed, add a token there instead of a literal. Beet comes in two strengths: solid (`color.accent`) only for the one main action per screen, price drops and errors; pale (`color.accentTint` fill with `accentText`, `components/TintPill.tsx`) for decoration such as counts, category pills and markers, never for something you press.
- Styles that use colours are built with `makeStyles((color) => ({ ... }))` from theme/ThemeProvider.tsx and read with `const styles = useStyles()`; colours passed as props come from `useTheme().color`. Pick colour roles by job: `ink` for text, `fill`/`onFill` for herb-filled controls, `band`/`onBand*` for the header band, `accentText` for beet text.
- Reuse the spacing, sizing and typography already used nearby rather than inventing new values.
- Every UI string goes into all three of i18n/en.ts, es.ts and pt.ts; never hardcode copy in a component.
- Mutation failures must reach the user (toast via lib/toast.ts or inline error), not only `console.error`.
- Prefer existing component patterns and screen organization over new layout abstractions.

## Data and API expectations

- The backend is a JSON API built with Fastify. Errors are `{ error: string }` (Zod failures add `issues`).
- Prisma is the source of truth for database entities and relationships.
- The `Ingredient` model is called a **Product** in the UI (tab, route `/products`, copy). Prisma, API routes, `apis/`, `hooks/`, screens and components keep `ingredient` names.
- Models in schema.prisma: Ingredient (the hub), IngredientPrice (append-only price observations), Supermarket, Category, PantryEntry, ShoppingList, ShoppingListEntry, Recipe, RecipeStep, RecipeIngredient, CookLog, Expense.
- Every query is scoped by `request.userId`, and any id the client sends (ingredient, supermarket, category, list) is checked for ownership before it is written.
- Money is integer minor units with a per-row currency; units come from `UNIT_LIST`. "Current price" is defined once in backend/src/lib/prices.ts.
- Route names and response shapes should stay consistent with the schema and existing server patterns.
- If you change the schema, use Prisma migrations:
  - For local development, create migrations with `npm --prefix backend run prisma:migrate`.
  - For deployment, apply committed migrations with `npm --prefix backend run prisma:deploy`.

## Practical guidance

- Start by reading the relevant files before making changes: the screen + its hook + its apis/ file for frontend work, the file in backend/src/routes/ for API work, and schema.prisma for database changes.
- For frontend work, prefer existing React Native patterns and keep screen logic easy to reason about.
- For backend work, keep request validation, Prisma queries, and response payloads obvious. Do not hide business logic in deeply nested callbacks.
- If there is uncertainty about a project behavior, verify it against the actual app structure before proposing a fix.
- When an item from docs/TODO.md ships, delete it (rewrite it to what is left if only part shipped). If it settled a rule worth keeping, add a dated line to docs/DECISIONS.md.

## Git

- Never add a `Co-Authored-By: Claude …` (or any other AI co-author/attribution) trailer to commit messages. Commits are authored by the user alone.
- Never add a "Generated with Claude Code" line (or any other AI attribution) to pull request titles or descriptions.

## Useful references

- [README.md](README.md)
- [docs/TODO.md](docs/TODO.md)
- [docs/DECISIONS.md](docs/DECISIONS.md)
- [backend/prisma/schema.prisma](backend/prisma/schema.prisma)
- [backend/src/server.ts](backend/src/server.ts)
- [app/](app/)
