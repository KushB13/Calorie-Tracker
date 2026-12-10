# Instructions for Claude / AI assistants

Before making any change in this repository, read and follow:

- **`docs/development-workflow.md`** — branch-per-change, pull requests only, never commit or push to `main`, CI must be green before merging, never commit secrets.
- **`docs/design.md`** — the visual design system every screen must follow.

Checks to run before pushing: `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`.
