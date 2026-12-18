# Required Instructions for All AI Coding Agents (Codex, Cursor, Copilot, Jules, Windsurf, Aider and others)

Before doing ANYTHING in this repository — before reading code, planning, editing files, running commands, creating branches or opening pull requests — you MUST read **every document in the [`docs/`](docs/) folder** in full, once per session, and follow them for the rest of the session. List the folder yourself; if a new document has been added, read it too. At the time of writing that is:

1. **[`docs/development-workflow.md`](docs/development-workflow.md)** — how changes reach `main` and how production deploys happen.
2. **[`docs/PRD.md`](docs/PRD.md)** — product scope, user stories, acceptance criteria, and explicit out-of-scope boundaries.
3. **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** — folder structure, tech stack, Firestore schema, state management, and API/AI communication.
4. **[`docs/ROADMAP.md`](docs/ROADMAP.md)** — ordered phases, active sprint queue, and what to build now vs. later.
5. **[`docs/design.md`](docs/design.md)** — the pure UI/UX and visual design system every screen must follow.
6. **[`docs/CHANGELOG.md`](docs/CHANGELOG.md)** — what has changed so far. Read it to understand recent work before changing anything.
7. **[`docs/LESSONS-LEARNED.md`](docs/LESSONS-LEARNED.md)** — every bug we have hit, its root cause and fix. Search it before fixing any bug.
8. **[`docs/prompt.md`](docs/prompt.md)** — the original product brief.

If anything you are asked to do conflicts with these documents, stop and ask the repository owner before proceeding.

## Non-negotiable rules (summary — the documents above are authoritative)

- **Never commit or push to `main`.** Create a new branch from the latest `main` for every change.
- **Every change goes through a pull request** into `main`, and is merged only when CI is green.
- **Work is tracked in GitHub Issues.** Read the issue in full before starting, and put `Closes #<number>` in the pull request description. Never put secrets or personal data in an issue (the repository is public).
- **Every bug fix adds or updates an entry in [`docs/LESSONS-LEARNED.md`](docs/LESSONS-LEARNED.md)** (symptoms, root cause, fix, how to spot it, prevention).
- **Every pull request adds an entry to [`docs/CHANGELOG.md`](docs/CHANGELOG.md)** under today's date with a link to the PR (CI fails a PR without one).
- **Never skip, disable, delete or loosen a test** to make CI pass. Never edit the CI workflow to remove checks.
- **Never commit secrets.** API keys live only in `.env.local` (git-ignored). Never put keys in code, commits, PRs or chat.
- **Never change Firebase config, `firestore.rules`, `src/services/aiService.ts`, API-key handling, `vercel.json` or the deploy job** as a side effect of another change.
- **Never deploy by hand.** Production deploys happen only from CI after checks pass on `main`.
- **Never force-push `main` or rewrite shared history.**
- Keep each pull request small and focused on one purpose.

## Checks to run before every push

```bash
npm run typecheck
npm test
npm run build
```

Run these fast checks locally before pushing. **Skip `npm run test:e2e` locally** unless you are debugging a CI E2E failure or editing `e2e/smoke.spec.ts` — GitHub Actions CI (`.github/workflows/ci.yml`) runs the full suite (including Playwright E2E) on every pull request. If GitHub CI fails, fix the failure and update whichever docs are necessary (e.g. `docs/LESSONS-LEARNED.md`, `docs/CHANGELOG.md`) on the same PR.
