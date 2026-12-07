const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");

// Keep the latest-message rule and accepted types from ubiquity/action-conventional-commits.
const acceptedTypes = new Set([
  "feat", "fix", "docs", "style", "refactor", "test", "build", "perf",
  "ci", "chore", "revert", "merge", "update", "wip",
]);
const acceptedPrefixes = ["Merge ", "Revert ", "Update ", "Initial commit"];

const { GITHUB_EVENT_NAME, GITHUB_EVENT_PATH, PR_HEAD_SHA } = process.env;
const event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8"));
const message = GITHUB_EVENT_NAME === "pull_request"
  ? execFileSync("git", ["log", "-1", "--format=%B", PR_HEAD_SHA, "--"], { encoding: "utf8" })
  : event.commits?.at(-1)?.message;

if (message === undefined) {
  console.log("No commits to check.");
} else {
  const type = message.split(":")[0].toLowerCase().replace(/\(\S*?\)/, "").replace(/[^a-z]/g, "");

  if (acceptedPrefixes.some((prefix) => message.startsWith(prefix)) || acceptedTypes.has(type)) {
    console.log("The latest commit message follows the conventional commit rule.");
  } else {
    console.error("The latest commit message does not follow the conventional commit rule.");
    process.exitCode = 1;
  }
}
