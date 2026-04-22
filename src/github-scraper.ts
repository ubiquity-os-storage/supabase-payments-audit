import { PermitData } from "./types";

interface GitHubComment {
  id: number;
  body: string;
  user: { login: string };
  created_at: string;
}

interface GitHubIssue {
  number: number;
  title: string;
  body: string | null;
  user: { login: string };
  created_at: string;
  labels: { name: string }[];
  repository_url: string;
}

export class GitHubScraper {
  private token: string;
  private baseUrl = "https://api.github.com";

  constructor(token: string) {
    this.token = token;
  }

  private async fetchJSON<T>(url: string): Promise<T> {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: "application/vnd.github.v3+json",
      },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    return res.json();
  }

  async scrapeIssueComments(
    owner: string,
    repo: string,
    issueNumber: number
  ): Promise<PermitData[]> {
    const permits: PermitData[] = [];
    const comments: GitHubComment[] = await this.fetchJSON(
      `${this.baseUrl}/repos/${owner}/${repo}/issues/${issueNumber}/comments?per_page=100`
    );

    for (const comment of comments) {
      const permitMatch = comment.body.match(
        /(?:permit|payment|payout|reward).*?(\$?\d+(?:\.\d+)?)\s*(USDC|USDT|UBQ|ETH|DAI)/i
      );
      if (permitMatch) {
        const repoUrl = `https://api.github.com/repos/${owner}/${repo}`;
        permits.push({
          issueNumber,
          commentId: comment.id,
          repository: `${owner}/${repo}`,
          contributor: comment.user.login,
          amount: permitMatch[1].replace("$", ""),
          token: permitMatch[2].toUpperCase(),
          network: "ethereum",
          createdAt: comment.created_at,
          status: "pending",
        });
      }
    }
    return permits;
  }

  async scrapeRepoIssues(
    owner: string,
    repo: string,
    labels: string[] = ["Price:"]
  ): Promise<PermitData[]> {
    const allPermits: PermitData[] = [];
    const labelQuery = labels.map((l) => `label:${l}`).join("+");
    const issues: GitHubIssue[] = await this.fetchJSON(
      `${this.baseUrl}/search/issues?q=repo:${owner}/${repo}+is:closed+${labelQuery}&per_page=100`
    );

    for (const issue of issues.items || []) {
      const permits = await this.scrapeIssueComments(owner, repo, issue.number);
      allPermits.push(...permits);
    }
    return allPermits;
  }

  async scrapeMultipleRepos(
    repos: Array<{ owner: string; repo: string }>
  ): Promise<PermitData[]> {
    const allPermits: PermitData[] = [];
    for (const { owner, repo } of repos) {
      const permits = await this.scrapeRepoIssues(owner, repo);
      allPermits.push(...permits);
      await new Promise((r) => setTimeout(r, 1000));
    }
    return allPermits;
  }
}
