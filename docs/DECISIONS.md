# Decisions

Settled rules for beetbox: what was decided, why, and when. Open work lives in [TODO.md](TODO.md); the history of what shipped lives in git.

How to use this file:

- Check here before proposing an approach. If an idea contradicts a line below, say what changed instead of quietly re-deciding it.
- One line per decision, grouped by topic, newest date in brackets. Replace a line when a decision changes; don't stack contradicting lines.
- Grilling sessions end here: decisions go into this file, the resulting work goes into TODO.md.

## Product and scope

- **Name: beetbox**, always lowercase in branding and copy, even at the start of a sentence (was ItsAllFood): an English name, cute to match the Beet & Herb mascots, pointing at the pantry rather than prices. Store bundle IDs are `com.beetbox.app`. The Expo account is `beetbox` and the web app lives at `beet-box.vercel.app` (`beetbox.vercel.app` belongs to someone else). The Expo project slug, the Render URL (`onrender.com` subdomains cannot be renamed), the local database name and storage keys keep the old name, because they are infrastructure, not branding. If it goes public: a store title like "beetbox: Pantry & Recipes" and a domain such as beetbox.kitchen (beetbox.com/.app/.io are taken). [2026-12-08]

- **Positioning:** a personal/household tool and a portfolio piece, not a product competing with meal planners. Public sign-ups stay off; household members and the demo user are created by hand in Supabase. [2026-12-06]
- **Out of scope:** day-by-day calendar planning, expiry / "eat by" dates, Google account connections, the FotMob API, scraping supermarket prices, renaming the `Ingredient` model. [2026-12-06]
- **Ingredient is the hub of the schema.** Pantry, shopping lists, recipes, prices and expenses are different ways of joining against it. [2026-10]
- **"Product" in the UI, `ingredient` in code.** Ready-made food and household items are products, not ingredients. Prisma, API routes, `apis/`, `hooks/`, screens and components keep `ingredient` names. [2026-12-06]
- **Units live on the line, not the product:** `RecipeIngredient`, pantry and list entries carry the unit; `Ingredient` has none. [2026-10]
- **Shared kitchen = household,** not multi-pantry: everything belongs to a household; join by invite code, no email invites. [2026-12-06]

## Products tab

- **List grouped by category,** groups A–Z with "Uncategorised" last; accordion state kept in memory only; a search hit opens its group. No product photos. [2026-12-06]
- **"Not food" categories** (`Category.isNonFood`) are excluded from recipe ingredient search and import auto-link; list, pantry, prices and expenses are unchanged. Uncategorised counts as food. [2026-12-06]

## Money and currency

- **Money is integer minor units with a per-row currency,** everywhere. `lib/parsePrice.ts` is the only string → minor-units parser and rejects more decimals than the currency's exponent (never guesses). [2026-10-29]
- **EUR and USD only for now:** `String` in the DB, Zod enum in validation (like `UNIT_LIST`), so widening is one line. The exponent table is generic. [2026-10-29]
- **Currency is snapshotted per observation,** so changing the setting never reinterprets history. [2026-10-29]
- **Never FX-convert.** Totals sum per currency; rows in other currencies are excluded and counted. [2026-11-07]
- **A list estimate picks its currency first** (the one that prices the most entries), then the cheapest price within it; prices in different currencies are never compared. The trip snapshot stores its currency (`ShoppingList.estimatedCurrency`). The price chart takes its currency from the selected range. [2026-12-07]
- **Currency setting is per device** (AsyncStorage, default from device locale). Cross-device would need a settings table, which the schema deliberately doesn't have. [2026-10-29]

## Prices

- **Prices are append-only observations.** Writes are INSERT-only; the route skips an identical observation (ingredient + store + pack + brand + price + currency) on the same UTC day and returns the existing row. [2026-10-29]
- **"Current price" = latest observation per (ingredient, store, normalized pack, brand),** defined once in `backend/src/lib/prices.ts`. No second definition in any consumer. [2026-10-29]
- **Brand is an observable, not identity.** It lives only on the price observation and never affects recipes, pantry, list identity or totals. Exception: branded products that _are_ the food (Nutella, Coca-Cola) are their own ingredient. [2026-10-29]
- **Brand matching is null-aware:** `null` matches only `null`; empty string → `null` at the route boundary. No `brandKey` column. [2026-10-29]
- **Brand is secondary text,** never a chart series, filter, column or tab (it keeps the store comparison honest: the cheapest €/kg is usually a different own-brand per store). [2026-11-07]
- **Unit prices in two families only:** g/kg → €/kg, ml/L → €/L. Every other unit shows the absolute price; no density guesses. [2026-11-07]
- **Promo prices** render as hollow markers and stay out of the headline trend. [2026-11-07]
- **Price chart:** dots + step lines, no smoothing; ranges 1M / 3M / 1Y / All, default 3M, no 1W. [2026-11-07]
- **Store comparison is a table** (latest €/kg per store with last-seen date), not overlaid lines. Overlay only once ≥2 stores each have ≥3 points in range. [2026-11-07]
- **Price history lives on the product page only;** the row sparkline was removed. [2026-11-13]

## Shopping lists and estimates

- **Estimate = cheapest current price per ingredient,** list store first, cheapest other store as fallback; whole packs needed × pack price. Known trade-off: loose produce priced per kg also rounds up. [2026-11-28]
- **Honest totals:** never show a total without "N of M priced". [2026-11-07]
- **Finishing a trip is one server transaction:** `completedAt`, the estimate snapshot, one `ESTIMATE` expense and the pantry merge. A list with nothing priced writes no expense. [2026-11-28]
- **The list's store pre-fills price capture,** and a prefill only ever comes from that store. [2026-11-30]
- **A finished trip is read-only.** Adding, editing, ticking or deleting entries, or changing the store, on a completed list returns 409. [2026-12-07]

## Expense ledger

- **Only `MANUAL` expenses can be edited or deleted;** `ESTIMATE` (and any other source) rows are locked so they never desync the list snapshot. [2026-11-09]
- **Off-list / impulse spending is the point** of the ledger: one-line add, amount + optional product or note. `spentAt` is stamped by the server (today). [2026-11-09]
- **Month-over-month view waits** for at least one month of real entries. [2026-11-09]

## Recipe import

- **Paste first, network last;** parsing never writes, and every import goes through a mandatory review screen. [2026-11-08]
- **Unknown units pass through as raw text,** never guessed. [2026-11-08]
- **URL fetch is locked down:** auth required, http(s) and standard ports only, DNS re-resolved per hop with private/loopback/link-local/CGNAT ranges blocked, ≤2 redirects, one 8 s deadline over the whole download, 2 MB cap, `text/html` only, no image fetches. [2026-11-29]
- **Import has its own per-user rate limits,** applied after auth: URL 1/30 s and 20/day, paste 1/3 s and 200/day. In memory, single instance. The global per-IP limiter is only a coarse guard. [2026-12-05]
- **No per-site support promise** in the copy: "works best on sites with structured recipe data; paste always works." [2026-11-08]

## Pantry and cooking

- **Never guess quantities across units.** Deducting or merging only happens when both rows are tracked and share a unit group (`1 kg − 250 g = 750 g`); untracked, "q.b." or cross-group rows are left alone. [2026-11]

## Design system

- **Herb & beet:** all colours, fonts, spacing and radii come from `theme/tokens.ts`. [2026-12]
- **Two strengths of beet:** solid only for the one main action per screen, price drops and errors; tint (`accentTint` + `accentText`) for decoration such as counts, pills and markers, never for something you press. [2026-12-06]
- **Mascots Beet & Herb:** cartoon sticker style (white outline, big anime eyes, blush), one character per screen, never on screens where you type or scan a list. The app icon is "Peekaboo + secret Herb"; its SVG sources live in `assets/brand/` and the PNGs in `assets/` are exported from them. [2026-12-08]
- **Where mascots may appear:** splash, intro, tip cards, empty states (only while the list is empty), celebrations, toasts and the waking-up screen. Never on sign-in, other forms or next to list rows; search with no results stays plain text. Every mascot state is one mascot, one line, at most one button. [2026-12-09]
- **Who goes where:** Herb (the chef and planner) on Recipes, Shopping list, Expenses and the Plan/Cook intro pages; Beet (the eater) on Pantry, Products, the error state (price-shock face) and the "Cooked it" celebration; both on splash and the Welcome page. [2026-12-09]
- **Mascots are code, not images:** `<Beet>` and `<Herb>` `react-native-svg` components with `face` and `pose` props; the sticker outline is drawn as shapes (react-native-svg has no filters); motion uses Reanimated and respects Reduce Motion. [2026-12-09]
- **Names in every language:** `beetbox`, Beet and Herb are never translated; all other copy exists in en, es and pt. [2026-12-09]

## First run

- **Splash:** native splash on phones (icon on herb green, `expo-splash-screen`), then a JS brand moment (best buds + lowercase wordmark), the only part web shows. Cold start only, at most ~1.2 s, tap to skip, static under Reduce Motion. If the server hasn't answered after 3 s the same screen says "waking up the server…". [2026-12-09]
- **Intro is the signed-out entry:** three swipeable pages (Welcome; Plan: pantry and lists; Cook: recipes, import, "Cooked it", prices as one secondary line). The last page has Try the demo and Sign in; the sign-in form is its own screen. A household page is added only once Household ships. [2026-12-09]
- **Language follows the device** (en/es/pt, fallback en) with a switch on the first intro page; the choice is saved. [2026-12-09]
- **Walkthrough = tip cards + one spotlight per tab,** no tour and no coach marks. A tip card shows on a tab's first visit; at most one spotlight per tab on its main action (screen dimmed except the target; tapping it does the action, anywhere else dismisses). If the target isn't on screen, a plain tip card instead. Must work on web. [2026-12-09]
- **"Seen" flags live on the device:** intro per device, tips per device per user (no settings table). Settings has "Replay intro & tips". Recruiters on a fresh browser always get the guided version. [2026-12-09]
- **Idle peek:** after 5 min without a touch a sleepy mascot slides in from the edge; tap sends it away. At most once per app session, main tabs only (never forms, sheets, recipe detail, cook mode or the intro). [2026-12-09]
- **Celebrations, first version:** mascot toast with a small hop on "Finish trip" (Herb) and "Cooked it" (Beet). Full-screen animations are later. [2026-12-09]

## Engineering

- **Errors reach the user.** A global `MutationCache.onError` toasts every failed mutation; mutations that show their own message set `meta: { handlesOwnError: true }`. [2026-11-30]
- **Server error text is never shown raw.** Known statuses map to i18n keys at the call site, so es/pt users never see English server text. [2026-11-30]
- **Every UI string exists in en, es and pt;** es/pt are typed against `en` so a missing key fails `tsc`. [2026-11-30]
- **Tests use Jest** (chosen over Vitest for real-world practice). Pure logic first, no UI/DB tests at the start, no coverage targets. [2026-11-29]
- **CI** runs on push to master and on PRs: Biome + `tsc` for the frontend, `tsc` for the backend, and nothing is allowed to fail. The pre-commit hook runs `biome check --staged --write`. [2026-11-30]
- **Big refactors go on their own branch, structure only:** one screen per commit (`refactor(<screen>): …`); a shared component gets its own commit first; every commit passes `tsc` and Biome; bugs found along the way get a separate `fix:` commit afterwards; device pass per screen; merge without squashing. [2026-11-29]
- **Repo hygiene:** `.claude` stays gitignored, `.github` is tracked. Old history (a localhost-only `backend/.env`, `backend/node_modules`) is not worth a rewrite. [2026-11-30]
- **Hosting stays on Render's free plan,** CV link included; pay only if the app is published to a store with real users. A cron-job.org ping on `/health` every 14 min, 08:00–24:00 Lisbon time, keeps the backend awake while staying well inside the 750 free instance hours a month (running out suspends every free service until the next month). Nights fall back to the waking-up screen. No front-end JSON demo. [2026-12-09]
- **Analytics:** Vercel Web Analytics can only ever cover the web build; native would need a separate product (PostHog/Mixpanel). Not added yet. [2026-11]
