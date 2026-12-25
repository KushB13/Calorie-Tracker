# Development Workflow & Main-Branch Protection Rules (`docs/development-workflow.md`)

> **Authoritative rules for anyone (human or AI assistant) changing this repository.**
> `main` is the production branch. It must always build, pass every test, and run.
> Every change reaches `main` only through a reviewed pull request with a green CI check.

> **AI assistants:** this document — like **every other document in `docs/`** (`PRD.md`,
> `ARCHITECTURE.md`, `ROADMAP.md`, `design.md`, `CHANGELOG.md`, `LESSONS-LEARNED.md`, `prompt.md`
> and any added later) — is required reading before any action. It is referenced by
> `AGENTS.md` (Codex, Cursor, Copilot agents, Jules, Windsurf, Aider…), `CLAUDE.md` (Claude),
> `GEMINI.md` (Gemini) and `.github/copilot-instructions.md` (GitHub Copilot). Those four files
> must stay in sync and must always point here; CI fails if any of them is missing or stops
> referencing this document, `docs/design.md`, `docs/CHANGELOG.md` or `docs/LESSONS-LEARNED.md`.

---

## How It Works (at a glance)

```
 1. Issue        Open (or pick) a GitHub issue that describes the change.          §12
 2. Branch       Create a new branch from the latest main.                          §2, §3
 3. Change       Make the change. Add tests. Follow docs/design.md for visuals.     §6
                 Fixing a bug? Search docs/LESSONS-LEARNED.md first.                §14
 4. Changelog    Add an entry to docs/CHANGELOG.md                                  §4
                 (and, for a bug fix, to docs/LESSONS-LEARNED.md).                  §14
 5. Check        Run fast checks locally (typecheck, unit tests, build); GitHub CI runs E2E. §5
 6. Pull request Push the branch, open a PR into main with "Closes #<issue>".       §4
 7. CI           GitHub runs the full suite. If anything fails, fix code & docs.       §5
 8. Merge        Squash and merge. GitHub blocks the merge until CI is green.       §10
 9. Deploy       CI re-runs on main, then deploys to Vercel production on its own.  §11
```

Nothing reaches `main` or production any other way. Branch protection (§10) enforces it.

---

## Table of Contents
0. [How It Works (at a glance)](#how-it-works-at-a-glance)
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
13. [Working With AI Assistants](#13-working-with-ai-assistants)
14. [Bugs & Lessons Learned](#14-bugs--lessons-learned)

---

## 1. The Golden Rules

1. **Never commit or push directly to `main`.** No exceptions — not for typos, not for "tiny" fixes.
2. **One new branch per change.** Every feature, fix, redesign or doc update starts on a fresh branch created from the latest `main`.
3. **Every change goes through a pull request (PR)** into `main`.
4. **A PR is merged only when CI is green.** A red or pending check means *do not merge*.
5. **Never break functionality to make something look better.** Visual work must not change data, store, API, Firebase or AI-key logic unless that is the explicit, stated goal of the PR.
6. **Never commit secrets.** API keys live only in `.env.local` (git-ignored) or the hosting/CI secret store.
7. **Never rewrite `main`'s history** (no force-push, no rebasing `main`, no deleting `main`).
8. **Every pull request updates [`docs/CHANGELOG.md`](CHANGELOG.md).** CI fails a PR that doesn't.
9. **Every change starts from a GitHub issue** and its PR links it with `Closes #<number>`.
10. **Every bug fix is recorded in [`docs/LESSONS-LEARNED.md`](LESSONS-LEARNED.md)**: symptoms, root cause, fix, how to spot it, and prevention. Search it before fixing any bug.

---

## 2. Step-by-Step: Making Any Change

Every change starts from a **GitHub issue** (see §12). If there isn't one yet, open one first.

```bash
# 1. Start from the latest main
git checkout main
git pull origin main

# 2. Create a new branch for this one change
git checkout -b feature/short-description

# 3. Make the change. Then add an entry to docs/CHANGELOG.md (see §4)

# 4. Run fast checks locally (see §5; GitHub CI runs the full Playwright E2E suite)
npm run typecheck
npm test
npm run build

# 5. Commit with a clear message (include docs/CHANGELOG.md)
git add <files> docs/CHANGELOG.md
git commit -m "Add weekly habit heatmap to Dashboard"

# 6. Push the branch (never main)
git push -u origin feature/short-description

# 7. Open a pull request into main on GitHub with "Closes #<issue>" in the
#    description. Put the PR number in your changelog entry, push again,
#    wait for every check to go green, then Squash and merge.

# 8. After merging, delete the branch and start the next change from fresh main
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
- **Green CI checks** (all three check jobs in §5).
- **Small, focused scope.** Prefer several small PRs over one giant PR. A reviewer should be able to understand the whole PR in one sitting.
- **Screenshots** for any visual change (before/after where possible).
- **A linked issue**: write `Closes #<number>` in the description so the issue closes
  automatically when the PR merges. (Tiny doc or typo fixes may skip this.)
- **A changelog entry** in [`docs/CHANGELOG.md`](CHANGELOG.md). **Required on every PR**; the
  **Changelog updated** CI check fails without one. How to write it:
  1. Find (or add) a heading for **today's date**, `## YYYY-MM-DD`, just below `[Unreleased]`.
  2. Under it, add a category heading with a link to your PR, for example
     `### Fixed ([#12](https://github.com/KushB13/Calorie-Tracker/pull/12))`. Categories:
     **Added**, **Changed**, **Fixed**, **Removed**, **Security**, **Infrastructure**.
     (You only know the PR number after opening it, so open the PR, then add the number and push.)
  3. Write one bullet per notable change, in plain words a non-developer can follow.
  4. Leave `[Unreleased]` empty unless work is merged without a PR number.
  - A PR that genuinely needs no entry (e.g. fixing a typo in the changelog itself) can carry the
    **`skip-changelog`** label instead. Use it rarely.
- **For a bug fix: a lessons-learned entry** in [`docs/LESSONS-LEARNED.md`](LESSONS-LEARNED.md)
  (new entry, or an update to the existing one if the bug came back). See §14.
- **No unrelated changes** (no drive-by reformatting, renames or refactors outside the PR's purpose).

Merging:
- Use **Squash and merge** so `main` gets one clean commit per PR.
- Delete the branch after merging.
- Only merge your own PR once it has been reviewed (or the owner has explicitly approved merging without review).

---

## 5. Continuous Integration (CI)

CI runs automatically on **every pull request** and on every push to `main`
(`.github/workflows/ci.yml` and `.github/workflows/changelog.yml`). All three check jobs must pass:

| Job | What it checks | Run locally |
|---|---|---|
| **Typecheck, unit tests & build** | TypeScript compiles (`tsc -b`); all Vitest unit tests in `src/__tests__/` pass; the production `vite build` succeeds | `npm run typecheck` · `npm test` · `npm run build` |
| **Browser smoke tests** | Playwright opens the real app in Chromium with sample data and confirms the auth screen, onboarding, all 4 tabs, the bottom bar, Log something, Add food, Profile and Trends render with **no runtime errors** | `npm run test:e2e` |
| **Changelog updated** | Pull requests only: the PR changes `docs/CHANGELOG.md`, unless it has the `skip-changelog` label | `git diff --name-only origin/main...` |
| **Deploy to Vercel (production)** | Runs **only on pushes to `main`**, and only after both jobs above pass. Deploys the app to production (see §11). Shown as *skipped* on pull requests — that is expected. | — |

Rules:
- **Fast local checks vs. full CI suite:** Before pushing, run the fast checks locally (`npm run typecheck`, `npm test`, `npm run build`). **Skip `npm run test:e2e` locally** unless you are debugging a CI E2E failure or directly editing `e2e/smoke.spec.ts` — GitHub Actions CI already runs the full suite (including Chromium E2E) on every PR.
- **When CI fails:** Fix the failing code/tests on the same PR **and** update whichever docs are necessary (for example, [`docs/LESSONS-LEARNED.md`](LESSONS-LEARNED.md), [`docs/CHANGELOG.md`](CHANGELOG.md), or affected specs) before merging.
- **Never skip, disable, delete or loosen a test to make CI green.** Fix the code instead. If a test is genuinely wrong, fix the test in its own clearly-explained commit.
- **Never mark CI as passing by editing the workflow** to remove steps.
- If CI fails, open the failed job's log on GitHub. For smoke tests, download the `playwright-report` artifact to see screenshots of the failure.
- If CI is flaky (fails, then passes on retry with no code change), report it and fix the root cause in a separate PR — don't ignore it.
- **New features should add tests**: unit tests for logic in `src/lib/` and `src/utils/`, and a smoke test in `e2e/smoke.spec.ts` for any new screen or sheet.

> **Local note:** unit tests never call live AI, even with real keys in `.env.local`, because
> nobody is signed in.

---

## 6. Do / Don't Checklist

### ✅ Do
- Branch from the **latest** `main` for every change.
- Run the fast checks locally before pushing (`typecheck`, `test`, `build`), and let GitHub CI run the full `test:e2e` suite (fix any CI failure and update affected docs on the PR).
- Add a `docs/CHANGELOG.md` entry in every PR, and link the PR's issue with `Closes #<number>`.
- Search `docs/LESSONS-LEARNED.md` before fixing a bug, and add or update an entry when you fix one.
- Keep UI work consistent with **`docs/design.md`** (colour tokens only, 12px text floor, 36px tap targets, Mona Sans only).
- Keep the canonical metric storage rule: persist `kg`, `cm`, `ml`; convert only at display.
- Write clear commit messages in the imperative mood ("Add…", "Fix…", "Update…").
- Ask before making a change that is large, risky, or touches data/auth/AI-key handling.
- Update this doc, `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/design.md` or `README.md` when you change how things work.

### ❌ Don't
- Don't commit or push to `main`, and don't force-push to `main`.
- Don't force-push to someone else's branch or rewrite shared history.
- Don't merge a PR with a red or still-running CI check.
- Don't use the `skip-changelog` label to avoid writing an entry for a real change.
- Don't commit `.env`, `.env.local`, API keys, tokens, passwords or service-account files.
- Don't change Firebase config, Firestore rules (`firestore.rules`), AI service code (`src/services/aiService.ts`) or API-key handling as a side effect of another change.
- Don't mix unrelated changes into one PR.
- Don't add new dependencies without a reason stated in the PR description.
- Don't delete or rename files other features depend on without checking every usage first.
- Don't use native `<input type="range">` sliders, hard-coded colours, or fonts other than Mona Sans (see `docs/design.md`).
- Don't leave debug code, `console.log` spam, commented-out blocks or temporary files in a PR.

---

## 7. Secrets & API Keys

- Real keys go only in **`.env.local`** (already in `.gitignore`) using the variable names in `.env.example`.
- **A name that starts with `VITE_` is public.** Vite copies its value into the site's script. Secrets have no `VITE_` and are read only in `api/`. The build stops if a Gemini key would end up in the site (`scripts/keepKeysOut.ts`).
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

**Status: enabled.** `main` is protected by a GitHub **ruleset** named `Protect main`. A direct
push to `main` was tested and GitHub rejected it (`GH013: Repository rule violations`). Branch
protection is free because the repository is public; a private repository would need GitHub Pro.

Where: GitHub → **Settings** → **Rules** → **Rulesets** → `Protect main`.

| Setting | Value | Effect |
|---|---|---|
| Enforcement status | **Active** | Rules are enforced |
| Bypass list | **Empty** | Applies to everyone, including the owner and AI assistants |
| Target branches | **Default branch** (`main`) | |
| Restrict deletions | ✅ | `main` cannot be deleted |
| Block force pushes | ✅ | `main`'s history cannot be rewritten |
| Require a pull request before merging | ✅, **0** required approvals | No direct pushes; solo owner can merge their own PR |
| Require status checks to pass | ✅, branches must be up to date | Merge button stays disabled until checks are green |
| Required checks | `Typecheck, unit tests & build`, `Browser smoke tests`, `Changelog updated` | |

Notes:
- Do **not** add `Deploy to Vercel (production)` as a required check. It is skipped on pull
  requests, so requiring it would block every merge.
- A check only appears in the **Add checks** search box after it has run at least once.
- If a collaborator joins, raise required approvals to **1**.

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

The app's settings used in production (Firebase's `VITE_*` values and the server-only
`GEMINI_*` keys) are **Vercel project environment variables** (Vercel → project → **Settings** → **Environment Variables**,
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

---

## 13. Working With AI Assistants

AI assistants (Claude, Gemini, Copilot, Codex, Cursor and others) follow this document like
everyone else. Their instruction files (`CLAUDE.md`, `GEMINI.md`, `AGENTS.md`,
`.github/copilot-instructions.md`) make them read every document in `docs/` first.

**What to ask, and what the assistant must do:**

| You say | The assistant must |
|---|---|
| "Work on issue #5" | Read issue #5 in full, branch from latest `main`, build only what the issue describes, add tests and a changelog entry, run fast local checks (`typecheck`, `test`, `build`), open a PR with `Closes #5`, and if GitHub CI fails, fix the failure and update any necessary docs. |
| "Fix this bug: …" | Search `docs/LESSONS-LEARNED.md` for a known fix, open a **Bug report** issue (or ask you to), then do the same as above with a `fix/` branch, and add or update a lessons-learned entry (§14). |
| "Add / change …" (no issue) | Open a **Feature request** issue describing it, then proceed as above. Ask first if the request is large or unclear. |
| "Merge it" | Merge only if every check is green, using **Squash and merge**, then confirm the deploy job on `main` succeeded. |
| "Something's broken on the live site" | Open a bug issue, and if it's urgent, revert the PR that caused it (§9) before fixing properly. |

**An assistant must never:** push to `main`, merge without your approval or with red checks,
skip or weaken tests, use `skip-changelog` to avoid a real entry, deploy by hand, or put keys or
personal data into code, commits, PRs, issues or chat.

**Tips:**
- One request = one issue = one PR. Smaller requests give better results.
- Ask the assistant to show you its plan before it starts on anything large.
- Check the PR's screenshots and the **Deploy to Vercel** run after merging.

---

## 14. Bugs & Lessons Learned

[`docs/LESSONS-LEARNED.md`](LESSONS-LEARNED.md) is the project's memory of every bug: what it
looked like, why it happened, how it was fixed, how to recognise it, and what stops it returning.
It means a bug only has to be figured out once.

**When a bug appears:**

1. **Search the log first** (Ctrl/Cmd+F) for the symptom, screen or exact error text.
   If it matches, follow that entry's *How to spot it* and *Fix*.
2. **Open a Bug report issue** (§12) with the symptoms and exact error text.
3. **Find the root cause**, not just the symptom. Ask "why did this happen?" until the answer is
   something the code or process can prevent.
4. **Fix it on a `fix/` branch** and add a test that fails without the fix whenever possible.
5. **In the same PR, add an entry** to `docs/LESSONS-LEARNED.md` using its template: next free
   `LL-` number, newest first, plus a row in its index. Include the issue and PR links.
6. **If the bug came back**, don't add a duplicate: update the existing entry's *Seen* line and
   strengthen its *Prevention*, since the previous prevention wasn't enough.

**Writing a good entry:**
- **Blameless**: describe what happened and why, not who did it.
- **Exact symptoms**: copy error messages word for word, so a future search finds them.
- **Concrete checks** under *How to spot it*: a command to run, a DevTools property to inspect.
- **Real prevention**: a test, CI check or rule. "Be more careful" is not prevention.
- **No secrets or personal data**: the repository is public. Use placeholders like `$KEY`.

Not every PR needs an entry: only ones that fix a bug (something that was broken). New features,
visual polish and docs changes don't.

