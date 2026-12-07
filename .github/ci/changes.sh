#!/usr/bin/env bash
set -euo pipefail

build=false
cypress=false
jest=false
knip=false
empty_strings=false
spellcheck=false

run_all() {
  build=true
  cypress=true
  jest=true
  knip=true
  empty_strings=true
  spellcheck=true
}

classify_paths() {
  local path
  while IFS= read -r -d '' path; do
    spellcheck=true
    if [[ $path == *.ts ]]; then
      empty_strings=true
    fi

    case "$path" in
      README.md|ci-optimization-report.md|.github/pull_request_template.md|docs/*.md)
        ;;
      src/*|build/*)
        build=true
        cypress=true
        jest=true
        knip=true
        ;;
      static/*)
        build=true
        cypress=true
        knip=true
        ;;
      tests/*|jest.config.json)
        jest=true
        knip=true
        ;;
      cypress/*|cypress.config.ts)
        cypress=true
        knip=true
        ;;
      .github/knip.ts|.github/empty-string-checker.ts|.cspell.json)
        knip=true
        ;;
      *)
        # Workflow files, toolchain and shared config, and unfamiliar paths.
        run_all
        return
        ;;
    esac
  done < "$1"
}

changed_paths=$(mktemp)
trap 'rm -f "$changed_paths"' EXIT
case "$GITHUB_EVENT_NAME" in
  pull_request)
    if git diff --name-only --no-renames -z "${BASE_SHA}...${HEAD_SHA}" -- > "$changed_paths"; then
      classify_paths "$changed_paths"
    else
      run_all
    fi
    ;;
  push)
    if [[ $GITHUB_REF == refs/heads/* ]] &&
      git diff --name-only --no-renames -z "$BASE_SHA" "$HEAD_SHA" -- > "$changed_paths"; then
      classify_paths "$changed_paths"
    else
      run_all
    fi
    ;;
  *)
    run_all
    ;;
esac

{
  printf 'build=%s\n' "$build"
  printf 'cypress=%s\n' "$cypress"
  printf 'jest=%s\n' "$jest"
  printf 'knip=%s\n' "$knip"
  printf 'empty_strings=%s\n' "$empty_strings"
  printf 'spellcheck=%s\n' "$spellcheck"
} >> "$GITHUB_OUTPUT"
