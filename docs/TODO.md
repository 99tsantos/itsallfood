# TODO

Open work only. Settled rules live in [DECISIONS.md](DECISIONS.md); what shipped lives in git history.

How to use this file:

- Delete an item when it ships (the commit is the record). If shipping it settled a rule worth keeping, add a line to DECISIONS.md.
- If only part of an item ships, rewrite it to say what is left.
- New items go under the section for their kind, not their date. Keep each to a few lines; a longer spec belongs in its own file under `docs/`.

## Next up

- [ ] **Products row content (Q8).** A provisional version is on screen (`27968df`: staple marker · "in pantry: 2 kg + 1x", newest price on the right, no age). Decide whether to keep it, trim it, or revert the commit.
- [ ] **Household** (Features below). Next feature in the agreed order: Products → Household → Evenings (Evenings needs both).
- [ ] **First run and mascots** (Features below). Comes after Household, which changes what a new user sees and adds the household intro page.
- [ ] **Device test pass** (below). Several shipped features have only been checked on web.

## Features

### Household (shared kitchen)

Short-term need: a partner will use the app.

- [ ] **Everything belongs to a household:** products, prices, pantry, lists, recipes, expenses. New `Household` + membership model; a migration gives every existing user a household of one and moves their rows from `userId` to `householdId`. Every route scopes by household instead of user; ownership checks follow.
- [ ] **Join by invite code** shown in Settings; the other person signs in and enters it. Their account is created by hand in the Supabase dashboard first.
- [ ] Later, only if costs are split: "who paid" on expenses.

### Evenings, planning and the takeaway habit

Goal: put food the user actually wants in front of them at the two moments they order takeaway: busy office evenings (tired, nothing ready) and treat nights (match nights, cravings). Depends on Products and Household.

- [ ] **Evening types:** **Busy** (office days: weekly pattern in Settings + single-day overrides) and **Treat** (match nights or a custom label), shown as "Thu · Busy", "Sat · Treat".
- [ ] **Calendar sync:** paste an `.ics` link in Settings (e.g. a team's fixture calendar from FotMob's "sync calendar" page). The backend re-fetches it daily through the existing safe fetcher (`backend/src/lib/recipeFetch.ts`); events kicking off at 17:00 or later become Treat evenings. Each fetch replaces feed-created evenings; ones removed by hand stay removed.
- [ ] **Week list:** 3–5 meals "for this week", no days. Missing ingredients → shopping list in one tap; tick a meal off when cooked; one batch cook can cover several.
- [ ] **Rule-based suggestions with a visible reason** ("lamb 30% below usual at Lidl · you have 5 of 7 · last cooked 6 weeks ago"). Filter: at most 2 missing non-staple ingredients, listed on the card. Rank: promo / below usual price → uses pantry items (staples excluded) → fewest missing → not cooked recently. Treat evenings: Fakeaway first. Busy evenings: ready portions first, then recipes under 30 min (`prepTimeMin + cookTimeMin`).
- [ ] **Fakeaway** recipe category (existing `RECIPE` categories, no schema change) for homemade fast food: wraps, burgers, pizza.
- [ ] **Ready-to-eat portions:** "Cooked it" on a batch records N portions; a "Ready to eat" strip shows them with "cooked Sunday" (no expiry dates); tap to eat one. Pairs with "Cooked → deduct from pantry".
- [ ] **Promo-led ideas:** logging a promo price suggests recipes using that product and offers to add them to the week list.
- [ ] **Nudges:** a strip at the top of Recipes on marked evenings, plus local phone notifications (~17:30) scheduled on each person's device for their own marked evenings. Web gets the strip only.
- [ ] **Takeaway in the expense ledger:** mark an expense as takeaway; the month view shows "Takeaway €64 ≈ 16 home-cooked meals" (≈ grocery spend ÷ meals logged with "Cooked it" that month). Blunt on purpose.

### Ledger

- [ ] **"What did you pay?" on finishing a trip.** Record the real total as the expense, keep the estimate as the list snapshot for comparison. This is the missing half of the ledger (the "typed total" that also caps the Receipt OCR idea).
- [ ] **Edit an expense.** `PATCH /expenses/:id` exists but has no `apis/` function, hook or UI.
- [ ] **Month-over-month view.** Allowed once there's a month of real entries (the ledger shipped 2026-11-09).

### Products

- [ ] **Merge duplicates.** Re-point prices, pantry/list rows and recipe lines from a duplicate ("tomates") to the keeper ("tomate"), then delete the duplicate. Delete alone is blocked while the duplicate is used in a recipe.

### Recipes

- [ ] **Recipe photos from the phone.** `expo-image-picker` (library + camera) in the recipe form. Decide storage first: `POST /uploads` backed by object storage (S3 / Cloudinary / Vercel Blob) returning `imageUrl`, or document URL-only as intentional. Local `file://` URIs don't survive across devices.
- [ ] **"Adapted from" + personal notes.** `Recipe.sourceUrl` exists (written by URL import); show it on the recipe page, add it to the form, and add a `notes` field.
- [ ] **Cooked → deduct from pantry.** Optional deduct step on "Cooked it" (`POST /recipes/:id/cook` only writes a `CookLog` today), following the same-unit-group rule in DECISIONS.md. Open: confirm sheet vs silent deduct, and whether to wait for servings scaling.
- [ ] **"Use it up" sort** on the Recipes hub: most pantry ingredients used, next to fewest-missing. Count only non-staple matches, or flour and oil inflate every score.
- [ ] **Cook mode:** step through `RecipeStep` rows one at a time.
- [ ] Later: `Recipe.isFavorite` / `rating`.

### Shopping list

- [ ] **Checked rows:** strike through and/or sort them to the bottom.

### First run and mascots

Rules in DECISIONS.md (Design system, First run). Work in this order; each step is usable on its own.

- [ ] **Language first:** the "Language provider + persisted language" refactor below is a prerequisite (device default, saved choice).
- [ ] **Mascot components:** `<Beet>` and `<Herb>` in `components/` with `react-native-svg`, `face` (default, happy, love it, hungry, price shock, nothing yet, done) and `pose` props, the outline drawn as shapes. First-version poses: Beet standing / peeking / price tag; Herb standing / cart / clipboard / chef (pot); both as "best buds". Redraw from `.impeccable/mascot-sketches/`; colours from `theme/tokens.ts` (add character tokens there).
- [ ] **Empty and error states:** build the `EmptyState` shared piece (one mascot, one line, ≤1 button) and use it for products, pantry, shopping list, recipes, an empty expenses month and a product with no prices. `ErrorState` gets Beet's price-shock face + retry. Search with no results stays plain text. All copy in en/es/pt.
- [ ] **Tip cards + spotlights:** a one-time tip card per tab (Herb: Recipes, Shopping list, Expenses; Beet: Pantry, Products), and at most one spotlight per tab on its main action (dimmed screen except the target, works on web, falls back to a tip card when the target isn't on screen). Seen flags in AsyncStorage per user; "Replay intro & tips" in Settings.
- [ ] **Intro + sign-in split:** three swipeable pages (Welcome: best buds + language switch; Plan: Herb with cart; Cook: Herb as chef, prices one secondary line) ending in Try the demo / Sign in; the form moves to its own screen. Intro-seen flag per device.
- [ ] **Splash:** install `expo-splash-screen` (icon on `#203828`), hold it until session + fonts are ready, then the JS brand moment (best buds + `beetbox`, ≤1.2 s, cold start only, tap to skip, static under Reduce Motion) replacing the `ActivityIndicator` screen in `app/_layout.tsx`. After 3 s without a server answer it says "waking up the server…".
- [ ] **Celebrations:** mascot toast with a small hop on "Finish trip" (Herb) and "Cooked it" (Beet).
- [ ] **Idle peek:** sleepy mascot slides in after 5 min without a touch; once per app session, main tabs only (not forms, sheets, recipe detail, cook mode, intro); tap to dismiss.
- [ ] **When Household ships:** a household intro page and the household pair pose.
- Later: full-screen celebration animations (e.g. Beet jumping out on Finish trip).

### Portfolio demo

Recruiters reach the app in one tap with no form.

- [ ] (a) Turn off "Allow new users to sign up" in Supabase.
- [ ] (b) One demo user with seeded data rich enough to show the charts (pantry, recipes, a list, a few months of price history); extend the re-runnable `backend/prisma/seed.ts`.
- [ ] (c) "Try the demo" button using the demo credentials (public by design; per-user scoping keeps real data separate). It lives on the last intro page (First run above); until that ships, put it on the sign-in screen.
- [ ] (d) Nightly reset that re-runs the seed for the demo user only.
- [ ] (e) Hosted web build as the CV link; confirm the Vercel deployment is live.
- [ ] (f) Render cold start (~1 min): set up the cron-job.org ping on `/health` (every 14 min, 08:00–24:00 Lisbon; see DECISIONS.md, Engineering). Can be done any time. The "waking up the server" message comes with the splash (First run above).
- [ ] (g) README: screenshots/GIF plus three lines on the auth design (JWKS token verification, `userId` scoping, ownership checks on every client-sent id).
- Later, only if the shared demo gets vandalised: Supabase anonymous sign-in for a per-visitor sandbox (needs CAPTCHA + cleanup of throwaway users).

## Bugs and correctness

- [ ] **Pantry merge, what's left.** Finishing a trip now converts within a unit group (1 kg + 500 g = 1.5 kg). Open: a tracked purchase on top of a presence-only row still leaves both rows (DECISIONS.md says untracked rows are left alone; decide whether a purchase should fill it in). Finishing a non-current list leaves its unchecked entries on the record (only the current list moves them; no UI path does this today).
- [ ] **Recipe import charset from `<meta charset>`.** The fetcher reads the charset from the `Content-Type` header only; a page that declares ISO-8859-1 only in its HTML still decodes as UTF-8.
- [ ] **Sheets ignore Reduce Motion.** `EntrySheet` and `IngredientModal` always slide in; check `AccessibilityInfo.isReduceMotionEnabled` and appear without the slide.
- [ ] **Picker query errors can toast twice.** `SupermarketCombobox` and `CategoryCombobox` toast a query error in a `useEffect` per mounted instance.

## Refactors and tech debt

- [ ] **Split the big screens,** on their own branch, following the refactor rules in DECISIONS.md:
  - `RecipeFormScreen` (~1080 lines) → state into a `useRecipeForm` hook backed by `useReducer`; the screen only renders.
  - `RecipeImportScreen` (~900) → its row linking (raw name → catalog via `IngredientTypeahead` + create sheet) is the same job the form does; extract one shared row editor for both.
  - `ShoppingListScreen` (~750) → header/estimate block and the row (check, amount editor, price capture) as components.
  - `IngredientModal` (three modes) → a read-only details view + one create/edit form.
  - Device pass per screen, ticked in the PR: recipe form (create, edit, add/remove/reorder ingredients and steps, inline-create a product, save + validation errors); import (paste, URL, link + create unmatched rows, confirm); shopping list (add, check, edit amount, capture price, change store, finish trip → pantry updated); product modal (create, edit, details → open full page).
- [ ] **Language provider + `useT()` + persisted language.** Move `AppLanguageContext`/`useAppLanguage` out of `app/_layout.tsx` into `i18n/LanguageProvider.tsx` with a `useT()` hook; persist the choice in AsyncStorage like `useAppCurrency`, default from `expo-localization`. Migrate screens off the `t` prop one at a time (both work side by side). Same pass: `screenTitles` duplicates `nav`; the `useMemo(getTranslations)` in `app/_layout.tsx` is pointless. Prerequisite for First run (the intro follows the device language).
- [ ] **`shared/` folder for FE/BE duplicates** (`normalizeName`, `UNIT_LIST` + base conversions, currency list). Backend `tsconfig` `rootDir: ".."` + `include: ["src", "../shared"]`; build output moves to `dist/backend/src/server.js`, so update `npm start` **and the Render start command** (the one way this breaks prod). Shared files are plain TS with no dependencies (no Zod) and no relative imports between each other (backend needs `.js` suffixes, Metro doesn't); frontend imports via `@/shared/...`. One commit, then watch the Render deploy.
- [ ] **One slim ingredient shape for every route.** `backend/src/lib/ingredientSelect.ts` with `INGREDIENT_SELECT = { id, name, categoryId, isStaple, stapleFloorQty, stapleFloorUnit, categoryRef: { select: { id, name } } }` (the only fields the app reads; checked 2026-11-29). Use it in `GET /ingredients` (`select` replaces `include`, keep `orderBy: updatedAt`) and the nested `ingredient` of pantry, shopping-list and recipe responses; narrow `BaseIngredient.categoryRef` in `apis/types.ts` to `Pick<Category, "id" | "name">` so `tsc` flags any lost field. Single-ingredient routes may keep full rows (no hook writes responses into the cache). Optional: drop price history from `GET /ingredients/:id` (the page loads `/prices`). Main win is one definition of "ingredient as the app sees it" and not shipping `userId`/`nameKey`; the byte saving is modest with compression on.
- [ ] **Backend ownership helpers.** "Supermarket/ingredient belongs to user, else 400" is copied 4× in `routes/expenses.ts` and again in `shoppingLists.ts`/`ingredients.ts`; "find list by id + userId, else 404" appears 5× in `shoppingLists.ts`. Small `findOwned…` helpers in `backend/src/lib/`. Do before Household, which rewrites every one of these checks.
- [ ] **Small backend dedupes.** One `quantityUnitRefine` instead of three (`lib/prices.ts`, `routes/ingredients.ts`, `lib/entryValidation.ts`); a `preferStore()` filter shared by `pickCheapestPriceObservation`/`pickLatestPriceObservation`, computing `estimatePackCount` once per observation; `FULL_INCLUDE = { ...PRICE_INCLUDE, categoryRef: true }`; `recipeFeeders.ts` `parseIngredientLines` re-implements `mergeIngredient` from `recipeParse.ts`; `MAX_STEPS`/`MAX_INGREDIENTS` live in three places.
- [ ] **Frontend dedupes.** `CURRENCY_LIST` (`lib/money.ts`), `PriceCurrency` (`apis/ingredients.ts`) and the `["EUR", "USD"]` literal in `SettingsScreen.tsx` → derive from `lib/money.ts`. The `Ingredient` type is declared in 4+ places (`apis/ingredients.ts`, `pantry.ts`, `recipes.ts`). The `apis/*.ts` files repeat `getX`/`createX`/`updateX`/`deleteX` per resource (small generic factory?).
- [ ] **Dead code.** `useAddRecipeIngredient` / `useUpdateRecipeIngredient` / `useDeleteRecipeIngredient` (and their routes), `useCreateShoppingList` / `useDeleteShoppingList`, `useShoppingListsQuery`, the unused `prices` field in `IngredientsScreen.tsx`, the commented-out `PRICE_HIDDEN` blocks, the obsolete `backend/scripts/backfill-name-keys.ts`, unused i18n keys.
- [ ] **Index hygiene.** Redundant prefix indexes on `IngredientPrice` (`[ingredientId]` is covered by `[ingredientId, supermarketId, observedAt]`), `RecipeStep` and `RecipeIngredient` (covered by their unique keys); unused `Expense.spentAt` and `Category.type` indexes; missing indexes on `Expense.supermarketId` and `Expense.shoppingListId` (FK columns hit by deletes/SetNull). Run `prisma format` in the same pass.
- [ ] **Design tokens adoption.** `theme/tokens.ts` has `text`, `space`, `radius` and `size`; many screens still use literal font sizes, radii and padding. Convert as files are touched.
- [ ] **Standardize on `@/` imports.** Configured in `tsconfig.json`, used by the route files only; convert relative `../` imports.
- [ ] **Shared UI pieces as screens need them:** `QuantityStepper`, `StatusIcon` (have/don't-have), `EmptyState` (specced under First run), `ScreenContainer`. Don't build them all up front.
- [ ] **Drop CORS `credentials: true`** in `backend/src/server.ts`. Auth is a bearer header; credentials only matter for cookies. No-op today, a liability later.
- [ ] **Document parent-scoped models.** `IngredientPrice`, `CookLog`, `RecipeStep`, `RecipeIngredient`, `ShoppingListEntry` have no `userId` and must always be queried through their parent (`where: { id, shoppingList: { userId } }`). Comment in `schema.prisma` + the same rule in AGENTS.md.
- [ ] **Document the Prisma 7 connection split.** `schema.prisma` has no `url` (it's in `prisma.config.ts` via `DIRECT_URL`), runtime reads `DATABASE_URL`; say which is which in the schema and `backend/.env.example`.
- [ ] **Small copy fixes:** PT "saving" wording; the default list name is saved localized; "Cart" vs "Shopping list" naming in i18n (code already says `shoppingLists`).

## Tooling and tests

- [ ] **Tests with Jest.** Frontend `lib/`: `jest-expo` preset. Backend: own config for ESM/NodeNext TypeScript (`ts-jest` ESM preset + `moduleNameMapper` stripping `.js` from relative imports, run with `NODE_OPTIONS=--experimental-vm-modules`; expect this to be the fiddly part). Add `test` scripts and the CI step. First files:
  1. `backend/src/lib/prices.ts`: `estimatePackCount` (16 cases written in the 2026-11-28 session) + `pickCheapestPriceObservation`.
  2. `backend/src/lib/recipeFetch.ts`: private/loopback/link-local/mapped address blocking.
  3. `backend/src/lib/recipeParse.ts`: pasted text → draft (headings, `1,5`/`½` quantities, unit aliases).
  4. `lib/parsePrice.ts` + `lib/money.ts`: typed price → minor units, exponent rules.
  5. Both `normalizeName` copies give identical output (case, accents, surrounding spaces; not plurals), until `shared/` lands.
- [ ] **`buildServer()` split** (comes with route tests). Move everything in `backend/src/server.ts` except `listen()` into `src/app.ts` so tests can `app.inject()` in memory. Route tests later: sign HS256 tokens with `jose` against a fake `SUPABASE_JWT_SECRET`; Postgres service container + `prisma migrate deploy` in CI (also validates migrations).
- [ ] **Faster phone testing loop.** SDK 58 is in, so Expo Go works again. Pick the loop: Expo Go for daily work (same Wi-Fi, or `npx expo start --tunnel`), EAS internal-distribution links instead of sending APKs, `expo-updates` + `eas update` for JS-only changes.
- [ ] **Verify the rate limit behind Render's proxy.** The global limiter keys by request IP but Fastify `trustProxy` isn't configured. Check the IP Fastify sees in production, trust only the real proxy hops, and confirm separate clients don't share a bucket.
- [ ] **Type-check `backend/prisma/seed.ts`, `prisma.config.ts` and `scripts/`.** `backend/tsconfig.json` only includes `src/**`, so CI never checks them (the demo plan relies on `seed.ts`). A second `tsconfig` with `noEmit`.
- [ ] **`start:all` child processes.** `scripts/start-all.js` exits when either child exits but doesn't stop the other or forward signals. Forward signals, terminate the sibling, keep a failing exit code.

## Device test pass

Shipped but only checked on web. Delete a line once you've seen it work on the phone.

- [ ] Product sheet: opens/closes with animation, keyboard doesn't cover fields
- [ ] Price capture: on a list row, in the product sheet, on the product page
- [ ] Price chart: ranges, €/kg toggle, promo markers, store table
- [ ] Recipe import: paste, URL, link/create rows, confirm
- [ ] Expense ledger: add, delete, month arrows
- [ ] Finish a trip: pantry updated, ledger row, success toast
- [ ] Product delete (and blocked while used in a recipe)
- [ ] Detail pages (recipe, product) open and back works
- [ ] Recipe edit: clearing optional fields saves; leaving the form resets it
- [ ] Pantry stepper: steps 100 g/ml, 0.5 kg/L, one tap at a time
- [ ] Saving something doesn't jump the list's scroll position

## Parked

Not now, on purpose. Each line says what would bring it back.

- **More currencies:** the exponent table is generic, so it's data, not code. When a real need appears.
- **FX conversion:** see DECISIONS.md (never convert). Only if totals across currencies become a real need.
- **Cross-device preferred currency:** needs a settings table. Probably arrives with Household.
- **Receipt OCR:** the ceiling is a photo of the receipt + typed total; do "What did you pay?" first.
- **Multi-store basket optimization:** "cheapest pack that covers the needed quantity, then lowest unit price".
- **Multi-store chart overlay:** gate is ≥2 stores each with ≥3 points in range.
- **Chart polish:** real time x-axis (gifted-charts forces constant step width; also fixes repeated same-day dates like "15/10 15/10 15/10"), y-axis padded to the data instead of a zero baseline, tappable dots.
- **`Brand` table:** brand stays a string. If barcodes / Open Food Facts ever land, the entity is a barcode-keyed `Product` (barcode + brand + name + pack) seeded from the brand string.
- **Multi-list store inheritance:** "default from the most recent list with a store".
- **`DISTINCT ON` for current prices:** `getCurrentPricesForIngredients` loads full history and dedupes in memory. Fine until the price table grows.
- **Server-side product search** (`GET /ingredients/search?q=`): when client-side filtering feels slow.
- **Server-side pantry join / cookable endpoint / find-or-create:** only if a second client appears or the client-side versions get slow.
- **Quantity-aware recipe matching** ("do I have _enough_"): needs density data for cups vs grams.
- **Ticking a list row adds it to the pantry immediately:** today the pantry updates on finishing the trip.
- **Servings scaling; barcode lookup (Open Food Facts).**
- **Same-category swaps** (cheddar for mozzarella): needs clean category data; bad swaps kill trust.
- **Pantry value** ("~€42 in pantry"): needs a decision on which price (cheapest/last/avg); a partial total risks looking authoritative.
- **Offline tolerance in the store.**
- **Analytics:** web only via `<Analytics />` from `@vercel/analytics/react`, gated to `Platform.OS === "web"` in `app/_layout.tsx`; native needs a different product.
- **AI recipe ideas** (decided 2026-12-06, not started). A button plus an optional "What do you feel like?" field (~200 chars; empty = surprise me) on the recipe/evening sheet. One backend endpoint builds the prompt from pantry, promos and evening type, asks for JSON in the recipe-draft shape, validates it with Zod and opens it in the import review screen; nothing is saved without confirm. Own per-user rate limit. Provider in config: Gemini API free tier first; Claude Haiku as the paid upgrade (~$0.45/month at 3 calls/week with web search, near zero without). Errors as toasts: Anthropic 402 `billing_error` → "AI credits ran out"; 429 / quota → "Daily AI limit reached, try tomorrow". Rejected: free-model aggregators, the Gemini phone app (no API).
- **On-device Gemini Nano:** Android-only, needs a dev build, weaker recipes. Portfolio curiosity.
- **Category icons:** preset food illustrations stored as a key on `Category`, chosen from a picker; no uploads.
- **Folder structure pass** (barrel `index.ts` files, component subfolders): only if navigation gets painful.
- **Watch for N+1 queries** as `include`-heavy endpoints grow.
