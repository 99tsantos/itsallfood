# Contributing

## Linting and formatting

- We use **[Biome](https://biomejs.dev/)** for linting and formatting.
- `npm run check` verifies everything; `npm run lint:fix` and `npm run format` fix what they can.
- The pre-commit hook runs `biome check --staged --write` on staged files.

## Pull requests

- CI (`.github/workflows/ci.yml`) runs on every PR and push to master: Biome + `tsc --noEmit` for the app, `tsc --noEmit` for `backend/`. All must pass.
- Avoid `any` and `// @ts-ignore` without a good reason.

## Project docs

- [AGENTS.md](../AGENTS.md): repo conventions (also what AI agents read).
- [TODO.md](TODO.md): open work.
- [DECISIONS.md](DECISIONS.md): settled rules and why.
