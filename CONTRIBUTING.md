# Contributing

## Linting & Formatting

- We use **[BiomeJS](https://biomejs.dev/)** for linting and formatting.
- Run `npm run lint:fix` to auto-fix issues.
- Run `npm run check` to verify everything.

## Pull Requests

- All PRs **must pass** `biome check` and unit tests.
- GitHub Actions will **automatically run** these checks.

## AI Agent Tips

✅ **Do:**

- Use `const` instead of `let` where possible.
- Avoid `any` types (use proper types).
- Run `biome check` before committing.

❌ **Don’t:**

- Commit code that fails `biome check`.
- Use `// @ts-ignore` without a good reason.
