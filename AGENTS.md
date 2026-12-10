# Required Instructions for All AI Coding Agents (Codex, Cursor, Copilot, Jules, Windsurf, Aider and others)

Before doing ANYTHING in this repository — before reading code, planning, editing files, running commands, creating branches or opening pull requests — you MUST read these two documents in full, once per session, and follow them for the rest of the session:

1. **[`docs/development-workflow.md`](docs/development-workflow.md)** — how changes reach `main`.
2. **[`docs/design.md`](docs/design.md)** — the visual design system every screen must follow.

If anything you are asked to do conflicts with these documents, stop and ask the repository owner before proceeding.

## Non-negotiable rules (summary — the documents above are authoritative)

- **Never commit or push to `main`.** Create a new branch from the latest `main` for every change.
- **Every change goes through a pull request** into `main`, and is merged only when CI is green.
- **Never skip, disable, delete or loosen a test** to make CI pass. Never edit the CI workflow to remove checks.
- **Never commit secrets.** API keys live only in `.env.local` (git-ignored). Never put keys in code, commits, PRs or chat.
- **Never change Firebase config, `firestore.rules`, `src/services/aiService.ts` or API-key handling** as a side effect of another change.
- **Never force-push `main` or rewrite shared history.**
- Keep each pull request small and focused on one purpose.

## Checks to run before every push

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
```

All four must pass. CI (`.github/workflows/ci.yml`) runs the same checks on every pull request.
