# CI optimization report

## Restart checklist

- [x] Read repository guidance and inventory the original CI.
- [x] Implement changed-path detection and job gates.
- [x] Reduce duplicate runs, toolchain setup, and other runner overhead.
- [x] Validate the final workflows and record scenarios and savings.

On restart, read this checklist and `git log --oneline` before continuing. The baseline is `0f6b2ea` on `development`.

## Original workflow inventory

Read `README.md`, all ten active workflows, the local CI scripts and configuration, and the package scripts the workflows invoke. There is no `AGENTS.md`, separate CI guide, or local composite action in the baseline.

The unauthenticated [Actions runs API](https://api.github.com/repos/ubiquity/supabase-payments-audit/actions/runs?per_page=30) returned seven runs. Job times below use `completed_at - started_at` from the corresponding jobs API. Each observed workflow has one sample. Failure durations can underestimate successful runs. Estimated times are marked and reflect the job steps and comparable jobs in this sample. Times are runner wall time before billing rounding.

| Workflow | Original triggers | Job and runner | Verification or side effect | Cost |
| --- | --- | --- | --- | --- |
| `build.yml` | All pushes, PRs, dispatch | `build`, Ubuntu 22.04 | Install dependencies, bundle TypeScript and CSS with esbuild, upload `static` | [50 s](https://github.com/ubiquity/supabase-payments-audit/actions/runs/24761164407) |
| `conventional-commits.yml` | All pushes | `Conventional Commits`, Ubuntu latest | Validate conventional commit messages with the Ubiquity action | 10–20 s estimated |
| `cspell.yml` | All pushes | `Check for spelling errors`, Ubuntu latest | Install the spell checker and run the repository spelling command | 45–75 s estimated |
| `cypress-testing.yml` | Build completed, dispatch | `cypress-run`, Ubuntu latest | Install, build, start the local server, run the browser suite, and upload failure media | [70 s](https://github.com/ubiquity/supabase-payments-audit/actions/runs/24761190838) |
| `deploy.yml` | Build completed | `Automatic Cloudflare Deploy`, Ubuntu 22.04 | Deploy the successful Build run’s `static` artifact to Cloudflare Pages | [10 s, failed](https://github.com/ubiquity/supabase-payments-audit/actions/runs/24761190834) |
| `jest-testing.yml` | PRs, dispatch | `testing`, Ubuntu latest | Install with immutable and cache integrity checks, run Jest with coverage, and publish the dashboard | [48 s](https://github.com/ubiquity/supabase-payments-audit/actions/runs/24761164431) |
| `knip-reporter.yml` | Knip completed | `knip-reporter`, Ubuntu latest | Download failed Knip results and report them to the PR | [6 s, failed](https://github.com/ubiquity/supabase-payments-audit/actions/runs/24761192708) |
| `knip.yml` | PRs | `run-knip`, Ubuntu latest | Check unused dependencies, files, and exports, and upload Knip JSON for reporting on failure | [54 s, failed](https://github.com/ubiquity/supabase-payments-audit/actions/runs/24761164418) |
| `no-empty-strings.yml` | PR opened, synchronized, reopened | `check-for-empty-strings`, Ubuntu latest | Scan added TypeScript lines for empty double-quoted strings and publish the existing findings check | [46 s, failed](https://github.com/ubiquity/supabase-payments-audit/actions/runs/24761164422) |
| `release-please.yml` | Pushes to `main`, dispatch | `release-please`, Ubuntu latest | Manage release PRs and releases targeting `main` | 15–30 s estimated |

## How the gates work

Build, Spell Check, Cypress, Jest, Knip, and Empty String Check each call `changes.yml` as their `changes` job. The reusable workflow has a single job on Ubuntu latest with a three-minute timeout. It checks out Git history and classifies paths without installing project dependencies. Conventional Commits checks commit metadata on every PR with a shallow checkout and the runner's Node.js.

- PRs compare the event's head commit with its merge base against the event's base commit. Branch pushes compare the before and after trees. The diff includes both sides of a rename. Tags, manual runs, and unavailable comparisons enable every relevant job. A missing detector output also lets the corresponding job run, while a failed detector still reports its failure. Workflow runs and existing job checks are created on docs-only PRs, with irrelevant jobs reporting skipped.
- Build covers `src/`, `build/`, and `static/`. Cypress also covers its specs, support files, fixtures, and config. Cypress now tests the PR merge commit directly and can be dispatched on its own.
- Jest covers `src/`, `build/`, `tests/`, and its config. It runs the full suite with coverage on matching PRs and pushes to `development`. There is one Jest suite and one Cypress spec. Affected-test selection would save neither suite setup nor a second test run, and the Jest mocks, fixtures, and config can affect its single suite.
- Knip covers source, build, test, Cypress, and static files, plus the CI scripts and config it analyzes. It produces JSON in a single invocation and still fails when it finds issues. The reporter runs when Knip fails.
- The empty-string check covers changed `.ts` files and shared CI inputs. It still runs the same diff scanner and reports findings under its existing check name. CSpell runs the existing repository spelling command on a nonempty diff and uses the installed, locked CSpell dependency.
- Edits to workflows, CI helpers, manifests, lockfiles, Node and package-manager configuration, TypeScript configuration, and other unclassified paths run all applicable checks. The docs-only rule covers the root README, this report, the PR template, and Markdown under `docs/`.
- Feature-branch pushes no longer duplicate the corresponding PR workflows. Build also retains pushes to `main` to feed the existing deployment path for the release branch. Build and Cypress run on tag pushes, and Conventional Commits and CSpell still handle tags. Release Please keeps its existing `main` trigger and target. Deployment checks the upstream Build job before entering the deployment group, so a docs-only run cannot displace a pending deployment. The deploy action receives the existing artifact and target inputs.
- Verification jobs cancel superseded runs for the same PR or ref. For path-gated workflows the concurrency group applies to the verification job, so a later docs-only push cannot cancel a running source check. Manual CI runs use their own groups. Deploy and release jobs use non-cancelling groups. GitHub's standard concurrency queue can replace a pending run with a newer one in the same group.
- Node CI uses `.nvmrc` and caches Yarn downloads by `yarn.lock`. Cypress uses its action's lockfile-keyed package and binary caches. Jobs that do not run Cypress skip its binary download. Installations and checks still run on cache hits. Runner jobs use standard Ubuntu with timeouts of 3–15 minutes, with headroom for cold caches and for successful deploys or reports to take longer than the observed failures.

## Example PR changes

All six `changes` jobs run in each column. The examples assume an ordinary PR opened or updated on GitHub.

| Job | Docs only, `README.md` | Jest area only, `tests/main.test.ts` | Workflow only, `.github/workflows/build.yml` |
| --- | --- | --- | --- |
| `build` | Skipped | Skipped | Runs |
| `Check for spelling errors` | Runs | Runs | Runs |
| `cypress-run` | Skipped | Skipped | Runs |
| `testing` | Skipped | Runs full Jest suite | Runs full Jest suite |
| `run-knip` | Skipped | Runs | Runs |
| `check-for-empty-strings` | Skipped | Runs | Runs |
| `Conventional Commits` | Runs | Runs | Runs |
| `Check upstream build` | Queries the skipped Build job | Queries the skipped Build job | Queries Build on workflow success |
| `Automatic Cloudflare Deploy` | Skipped | Skipped | Runs if Build succeeds |
| `knip-reporter` | Skipped | Runs if Knip fails | Runs if Knip fails |

## Validation

- `actionlint -no-color -verbose` using the checksum-verified official v1.7.12 release exited 0 with `Found 0 errors in 11 files`. PyYAML parsed all 11 workflows and confirmed a timeout on each runner job. `shellcheck .github/ci/changes.sh`, `node --check .github/ci/check-commit.cjs`, and `git diff --check` passed.
- In a temporary Git repository, the classifier produced the table's outputs on a diverged PR base. It also passed cases for application source, Cypress specs, static files, Jest config, a rename across areas, an unknown path, shared config, a lockfile, a Node version change, an empty diff, a branch push, a missing push base, a tag, and a manual dispatch. Conventional Commits returned the expected exits for valid and invalid PR heads and pushes, its existing automatic-message exceptions, and a tag with an empty commits list.
- With Node 20.10.0 and Yarn 1.22.22, the frozen install passed, including the Jest install flags. `yarn build` passed. `NODE_ENV=test yarn test` passed one suite and one test with coverage and a generated summary. `yarn cy:run` against `yarn start` passed one Electron spec and one test. `yarn format:cspell` checked 24 files with zero issues. `yarn --silent knip --reporter json` exited 0 and returned empty findings.
- The public Actions jobs API returned the expected `build` job and conclusion on the sampled run. Hosted checks, the GitHub API publication from the empty-string scan and Knip reporter, Cloudflare deployment, and release publishing were outside the local verification. The public history contains failed examples of both downstream reporting and deployment.

## Estimated savings and owner actions

Existing status check names are preserved. Branch protection, deployment, and release can use the existing repository settings and configured credentials.

For a same-repository source PR with one feature-branch push and one PR run, the baseline is about **8.1 runner minutes**. It includes two Build, Cypress, and Deploy chains, one Jest, Knip, and empty-string run, and the original push-only commit and spelling checks. Using the original job timings for retained work, 6 s per detector, 6 s for the local commit check, and 8 s for the deployment query, the new estimate is **6.5 runner minutes**. That saves about **1.6 minutes per typical source PR** before crediting warm caches or cancelled stale runs. A docs-only PR with the same event pattern saves about **6 minutes**. A source PR from a fork can cost about **1.8 minutes more** because the base repository previously had no duplicate feature-branch push and now gets spelling and commit checks on the PR.

At an illustrative volume of **10 same-repository source PRs per month**, the estimate is **16 runner minutes saved per month**. The seven public samples do not establish a monthly rate. These are runner wall-time estimates before any billing rounding.
