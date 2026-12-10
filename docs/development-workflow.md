# Development Workflow & Main-Branch Protection Rules (`docs/development-workflow.md`)

> **Authoritative rules for anyone (human or AI assistant) changing this repository.**
> `main` is the production branch. It must always build, pass every test, and run.
> Every change reaches `main` only through a reviewed pull request with a green CI check.

> **AI assistants:** this document — like **every other document in `docs/`** (`design.md`,
> `CHANGELOG.md`, `prompt.md` and any added later) — is required reading before any action. It is referenced by
> `AGENTS.md` (Codex, Cursor, Copilot agents, Jules, Windsurf, Aider…), `CLAUDE.md` (Claude),
> `GEMINI.md` (Gemini) and `.github/copilot-instructions.md` (GitHub Copilot). Those four files
> must stay in sync and must always point here; CI fails if any of them is missing or stops
> referencing this document, `docs/design.md` or `docs/CHANGELOG.md`.

---

## Table of Contents
1. [The Golden Rules](#1-the-golden-rules)
2. [Step-by-Step: Making Any Change](#2-step-by-step-making-any-change)
3. [Branch Naming](#3-branch-naming)
4. [Pull Request Requirements](#4-pull-request-requirements)
5. [Continuous Integration (CI)](#5-continuous-integration-ci)
6. [Do / Don't Checklist](#6-do--dont-checklist)
7. [Secrets & API Keys](#7-secrets--api-keys)
8. [Keeping a Branch Up to Date & Resolving Conflicts](#8-keeping-a-branch-up-to-date--resolving-conflicts)
9. [Undoing a Bad Change](#9-undoing-a-bad-change)
10. [Repository Settings That Enforce These Rules](#10-repository-settings-that-enforce-these-rules)
11. [Deployment (Vercel)](#11-deployment-vercel)
12. [Issues: Tracking Work](#12-issues-tracking-work)

---

## 1. The Golden Rules

1. **Never commit or push directly to `main`.** No exceptions — not for typos, not for "tiny" fixes.
2. **One new branch per change.** Every feature, fix, redesign or doc update starts on a fresh branch created from the latest `main`.
3. **Every change goes through a pull request (PR)** into `main`.
4. **A PR is merged only when CI is green.** A red or pending check means *do not merge*.
5. **Never break functionality to make something look better.** Visual work must not change data, store, API, Firebase or AI-key logic unless that is the explicit, stated goal of the PR.
6. **Never commit secrets.** API keys live only in `.env.local` (git-ignored) or the hosting/CI secret store.
7. **Never rewrite `main`'s history** (no force-push, no rebasing `main`, no deleting `main`).

---

## 2. Step-by-Step: Making Any Change

Every change starts from a **GitHub issue** (see §12). If there isn't one yet, open one first.

```bash
# 1. Start from the latest main
git checkout main
git pull origin main

# 2. Create a new branch for this one change
git checkout -b feature/short-description

# 3. Make the change, then run every check locally (see §5)
npm run typecheck
npm test
npm run build
npm run test:e2e

# 4. Commit with a clear message
git add <files>
git commit -m "Add weekly habit heatmap to Dashboard"

# 5. Push the branch (never main)
git push -u origin feature/short-description

# 6. Open a pull request into main on GitHub with "Closes #<issue>" in the
#    description, wait for CI to go green, get it reviewed, then merge.

# 7. After merging, delete the branch and start the next change from fresh main
git checkout main
git pull origin main
git branch -d feature/short-description
```

---

## 3. Branch Naming

| Prefix | Use for | Example |
|---|---|---|
| `feature/` | New screens, components, capabilities | `feature/habit-heatmaps` |
| `fix/` | Bug fixes | `fix/sheet-under-dock` |
| `design/` | Visual-only changes that follow `docs/design.md` | `design/food-log-spacing` |
| `docs/` | Documentation only | `docs/workflow-rules` |
| `chore/` | Tooling, dependencies, CI, config | `chore/ci-smoke-tests` |
| `claude/` | Branches created by Claude Code sessions | `claude/ci-pr-checks` |

- Use lowercase words separated by hyphens.
- One branch = one purpose. If you find an unrelated problem, open a **separate** branch and PR for it.
- Never reuse a branch after its PR has been merged; start a new one from `main`.

---

## 4. Pull Request Requirements

Every PR into `main` must have:

- **A clear title** describing the change (e.g. "Fix bottom sheets rendering under the dock").
- **A description** with:
  - **Summary** — what changed and why.
  - **Test plan** — which checks were run and what was verified (screens visited, flows tried).
  - **Out of scope** — anything deliberately left for a follow-up PR.
- **A green CI check** (both jobs in §5).
- **Small, focused scope.** Prefer several small PRs over one giant PR. A reviewer should be able to understand the whole PR in one sitting.
- **Screenshots** for any visual change (before/after where possible).
- **A linked issue**: write `Closes #<number>` in the description so the issue closes
  automatically when the PR merges. (Tiny doc or typo fixes may skip this.)
- **A changelog entry** in [`docs/CHANGELOG.md`](CHANGELOG.md) under `[Unreleased]`, in the right
  category (Added / Changed / Fixed / Removed / Security / Infrastructure). When the PR merges,
  move its entries under that day's date heading with the PR number (in the same PR if you know
  the date, otherwise in the next PR).
- **No unrelated changes** (no drive-by reformatting, renames or refactors outside the PR's purpose).

Merging:
- Use **Squash and merge** so `main` gets one clean commit per PR.
- Delete the branch after merging.
- Only merge your own PR once it has been reviewed (or the owner has explicitly approved merging without review).

---

## 5. Continuous Integration (CI)

CI runs automatically on **every pull request** and on every push to `main`
(`.github/workflows/ci.yml`). Both check jobs must pass:

| Job | What it checks | Run locally |
|---|---|---|
| **Typecheck, unit tests & build** | TypeScript compiles (`tsc -b`); all Vitest unit tests in `src/__tests__/` pass; the production `vite build` succeeds | `npm run typecheck` · `npm test` · `npm run build` |
| **Browser smoke tests** | Playwright opens the real app in Chromium with demo data and confirms the auth screen, onboarding, all 4 tabs, bottom navigation, Quick Capture, Food Logger sheet, Profile and Weight Trend render with **no runtime errors** | `npm run test:e2e` |
| **Deploy to Vercel (production)** | Runs **only on pushes to `main`**, and only after both jobs above pass. Deploys the app to production (see §11). Shown as *skipped* on pull requests — that is expected. | — |

Rules:
- **Never skip, disable, delete or loosen a test to make CI green.** Fix the code instead. If a test is genuinely wrong, fix the test in its own clearly-explained commit.
- **Never mark CI as passing by editing the workflow** to remove steps.
- If CI fails, open the failed job's log on GitHub. For smoke tests, download the `playwright-report` artifact to see screenshots of the failure.
- If CI is flaky (fails, then passes on retry with no code change), report it and fix the root cause in a separate PR — don't ignore it.
- **New features should add tests**: unit tests for logic in `src/lib/` and `src/utils/`, and a smoke test in `e2e/smoke.spec.ts` for any new screen or sheet.

> **Local note:** if your `.env.local` contains real Gemini keys, one unit test in
> `src/__tests__/hardening.test.ts` makes a live AI call and may time out locally.
> CI has no keys, so it runs fully offline. To reproduce CI exactly, temporarily move
> `.env.local` aside before running `npm test`.

---

## 6. Do / Don't Checklist

### ✅ Do
- Branch from the **latest** `main` for every change.
- Run all four checks locally before pushing (`typecheck`, `test`, `build`, `test:e2e`).
- Keep UI work consistent with **`docs/design.md`** (tokens, 12px text floor, 36px tap targets, Unbounded/Inter/JetBrains Mono only).
- Keep the canonical metric storage rule: persist `kg`, `cm`, `ml`; convert only at display.
- Write clear commit messages in the imperative mood ("Add…", "Fix…", "Update…").
- Ask before making a change that is large, risky, or touches data/auth/AI-key handling.
- Update this doc, `docs/design.md` or `README.md` when you change how things work.

### ❌ Don't
- Don't commit or push to `main`, and don't force-push to `main`.
- Don't force-push to someone else's branch or rewrite shared history.
- Don't merge a PR with a red or still-running CI check.
- Don't commit `.env`, `.env.local`, API keys, tokens, passwords or service-account files.
- Don't change Firebase config, Firestore rules (`firestore.rules`), AI service code (`src/services/aiService.ts`) or API-key handling as a side effect of another change.
- Don't mix unrelated changes into one PR.
- Don't add new dependencies without a reason stated in the PR description.
- Don't delete or rename files other features depend on without checking every usage first.
- Don't use native `<input type="range">` sliders or fonts outside the 3-font lock (see `docs/design.md`).
- Don't leave debug code, `console.log` spam, commented-out blocks or temporary files in a PR.

---

## 7. Secrets & API Keys

- Real keys go only in **`.env.local`** (already in `.gitignore`) using the variable names in `.env.example`.
- **Never paste keys into code, commits, PR descriptions, issues, or chat.** If a key is exposed anywhere public or shared, **rotate it immediately** in the provider's console (e.g. Google AI Studio) and update `.env.local`.
- Before every commit, check what is staged:
  ```bash
  git status
  git diff --cached --name-only
  ```
  If `.env.local` or any key appears, unstage it (`git restore --staged <file>`) before committing.
- CI does not need AI keys; tests run offline by design. Don't add keys to the workflow.

---

## 8. Keeping a Branch Up to Date & Resolving Conflicts

If `main` has moved on while your PR is open:

```bash
git checkout your-branch
git fetch origin
git merge origin/main        # bring main's latest changes into your branch
# resolve any conflicts, then re-run all checks
npm run typecheck && npm test && npm run build && npm run test:e2e
git push
```

- Prefer **merging `main` into your branch** over rebasing a branch others may have pulled.
- When resolving conflicts, keep **both** sides' intent; never blindly accept "ours" or "theirs" for logic you don't understand.

---

## 9. Undoing a Bad Change

If something broken reaches `main`:

1. **Don't** push a fix or reset directly on `main`.
2. Use GitHub's **Revert** button on the merged PR (or `git revert <merge-commit>` on a new branch) — this creates a revert PR.
3. Let CI pass on the revert PR and merge it to restore `main` quickly.
4. Fix the underlying problem properly on a new branch with its own PR.

---

## 10. Repository Settings That Enforce These Rules

The repository owner should enable branch protection for `main`
(GitHub → **Settings** → **Branches** → **Add branch ruleset** / **Add rule**, branch name pattern `main`):

- ✅ **Require a pull request before merging**
  - ✅ Require approvals: **1** (optional for a solo project)
  - ✅ Dismiss stale approvals when new commits are pushed
- ✅ **Require status checks to pass before merging**
  - ✅ Require branches to be up to date before merging
  - Required checks: **`Typecheck, unit tests & build`** and **`Browser smoke tests`**
    (they appear in the search box after CI has run at least once)
- ✅ **Block force pushes**
- ✅ **Restrict deletions**
- ✅ (Recommended) **Do not allow bypassing the above settings**, so the rules apply to admins too

With these settings, GitHub itself refuses direct pushes to `main` and disables the
**Merge** button until CI is green — the rules in this document are then enforced
automatically, not just by convention.

---

## 11. Deployment (Vercel)

Production is hosted on Vercel, but **Vercel never builds on its own**. The only way code reaches
production is:

```
PR → CI green → merge to main → CI runs again on main → both checks pass → Deploy job → production
```

- [`vercel.json`](../vercel.json) sets `"git": { "deploymentEnabled": false }`, which turns off
  Vercel's automatic builds for every branch: no preview builds on pull requests and no instant
  build when `main` changes.
- The **Deploy to Vercel (production)** job in `.github/workflows/ci.yml` runs `vercel pull`,
  `vercel build --prod` and `vercel deploy --prebuilt --prod`. It `needs` both check jobs, so a red
  check means nothing ships. Deploys queue one at a time and are never cancelled midway.
- If a bad change reaches production, **revert it with a PR** (§9). Merging the revert redeploys.
- **Never deploy by hand** (`vercel --prod` from a laptop) and never re-enable Vercel Git
  deployments, or untested code can reach production.

### One-time setup (repository owner)

The deploy job runs in the GitHub **`production` environment** and reads three
**environment secrets** from it. Only the deploy job can read them; the check jobs that run on
pull requests cannot.

1. GitHub → **Settings** → **Environments** → **New environment**, named exactly **`production`**.
2. **Deployment branches and tags** → **Selected branches and tags** → add rule type **Branch**,
   name pattern **`main`**, so only `main` can deploy.
3. **Environment secrets** → **Add environment secret** for each of:

| Secret | Where to find it |
|---|---|
| `VERCEL_TOKEN` | Vercel → avatar → **Account Settings** → **Tokens** → **Create Token** (scope it to the team that owns the project). |
| `VERCEL_ORG_ID` | Vercel → team **Settings** → **General** → **Team ID** (starts with `team_`). Personal Hobby accounts are teams too; use the Team ID of the team that owns the project. |
| `VERCEL_PROJECT_ID` | Vercel → the project → **Settings** → **General** → **Project ID**. |

(Alternatively, run `npx vercel link` locally and copy `orgId` and `projectId` from the generated
`.vercel/project.json`. The `.vercel/` folder is git-ignored; never commit it.)

The app's `VITE_*` keys used in production (Firebase and Gemini) are **Vercel project
environment variables** (Vercel → project → **Settings** → **Environment Variables**,
*Production*). `vercel pull` downloads them during the deploy job; they are never stored in
GitHub or in the repository.

If the secrets are missing, the deploy job fails with a message pointing to this section and
production stays on the previous version — CI checks on pull requests are unaffected.

Optional: in the `production` environment, add yourself as a *required reviewer* to approve
each production deploy manually.

---

## 12. Issues: Tracking Work

All planned work, bugs and ideas live in
[GitHub Issues](https://github.com/KushB13/Calorie-Tracker/issues), not in chat history or
private notes.

- **Open an issue before starting work.** Use a template: **Bug report** (what happened,
  steps, expected result) or **Feature request** (what and why, where, "done when" checklist).
- **One issue = one pull request**, ideally. Split big issues into smaller ones.
- **Link the PR** with `Closes #<number>` in its description. GitHub closes the issue on merge.
- **AI assistants**: when asked to work on an issue, read it in full first, work only on what
  it describes, and link it from the PR.
- **Never put secrets or personal data in an issue.** The repository is public: no API keys,
  passwords, tokens, `.env` contents, or personal health data. Crop screenshots.

Labels:

| Label | Use for |
|---|---|
| `bug` | Something broken or wrong |
| `feature` | New feature, screen or section |
| `design` | Visual work governed by `docs/design.md` |
| `infra` | CI, deploys, tooling, dependencies |
| `documentation` | Changes to docs only |

