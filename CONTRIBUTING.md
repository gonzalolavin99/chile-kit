# Contributing

This repo is built task by task from the backlog in [`docs/PLAN.md` §10](docs/PLAN.md#10-backlog-ready-for-the-agent-factory). Humans and AI agents follow the same rules.

## Workflow

1. Pick the next task whose dependencies are merged. One task = one branch = one PR.
2. Branch name: `ck-07-easter-algorithm`. PR title: `CK-07: Easter algorithm`.
3. Read the PLAN section the task points to before writing code. If the plan is wrong or incomplete, fix the plan **in the same PR** and say so in the description.
4. PR description: what changed, how it was tested, which acceptance criteria are met, anything left open.

## Definition of done

- [ ] Acceptance criteria from the backlog row are met.
- [ ] Tests added for the happy path and every edge case listed in the plan.
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run smoke`, `npm run size` pass locally and in CI.
- [ ] No new runtime dependency (dev dependencies are fine if justified in the PR).
- [ ] Public API changes documented in README and JSDoc.
- [ ] Any legal rule or data table has its source in `docs/SOURCES.md`.

## Rules

- **Never code a legal rule from memory.** Quote the law/decree in `SOURCES.md` and back it with an official fixture.
- **No real personal data.** RUTs in tests come from `generateRut`; names are invented.
- **No network in tests.** Everything runs offline after `npm ci`.
- **No `Date` for calendar arithmetic** — use `src/core`.
- Conventional commits (`feat(rut): …`, `fix(holidays): …`, `test: …`, `docs: …`).
- Keep PRs small (< ~400 changed lines excluding fixtures/data).

## Commands

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
npm run smoke   # runs the built binary, then the packed package with import and require
npm run size    # bundle size of each entry against its budget
```

## Releasing

1. Add the changes under a new version in `CHANGELOG.md` and set the same `version` in `package.json`.
2. Merge to `main` with CI green (CI already runs `npm publish --dry-run`).
3. In GitHub, Actions → **Release** → Run workflow on `main`. Leave "publish" unticked for a dry run; tick it only for the real publish.

How npm trusts the workflow:

- **First publish (0.1.0).** npm can only trust a package that already exists, so the first publish uses an npm granular access token: read and write on packages, the shortest expiry that covers the release, stored as the `NPM_TOKEN` secret of the `npm` environment (Settings → Environments → npm, deployment branches limited to `main`).
- **Right after it.** On npmjs.com, in the package's settings, add a trusted publisher: GitHub Actions, user `gonzalolavin99`, repository `chile-utils`, workflow `release.yml`, environment `npm`. Then delete the token on npmjs.com and the `NPM_TOKEN` secret, and set Publishing access to "Require two-factor authentication and disallow tokens". From then on the Release workflow publishes through OIDC with no stored token.

The repository and the package were called `chile-kit` until the first release (docs/PLAN.md §5.11).
