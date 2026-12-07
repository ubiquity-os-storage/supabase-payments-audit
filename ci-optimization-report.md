# CI optimization report

## Restart checklist

- [x] Read repository guidance and inventory the original CI.
- [x] Implement changed-path detection and job gates.
- [ ] Reduce duplicate runs, toolchain setup, and other runner overhead.
- [ ] Validate the final workflows and record scenarios and savings.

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
