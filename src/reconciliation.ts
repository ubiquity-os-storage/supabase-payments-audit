import { PermitData, ReconciliationReport, SupabasePermit } from "./types";

export class Reconciler {
  deduplicate(permits: PermitData[]): PermitData[] {
    const seen = new Map<string, PermitData>();
    const deduped: PermitData[] = [];

    for (const permit of permits) {
      const key = `${permit.repository}-${permit.issueNumber}-${permit.contributor}-${permit.amount}-${permit.token}`;
      if (seen.has(key)) {
        const existing = seen.get(key)!;
        if (permit.commentId && existing.commentId) {
          existing.status = "duplicate";
          continue;
        }
      }
      seen.set(key, permit);
      deduped.push(permit);
    }
    return deduped;
  }

  diffAgainstDatabase(permits: PermitData[], dbRecords: SupabasePermit[]): PermitData[] {
    const dbKeys = new Set(
      dbRecords.map((r) => `${r.issue_number}-${r.contributor_id}-${r.amount}-${r.token}`)
    );
    return permits.filter((p) => {
      const key = `${p.issueNumber}-${p.contributor}-${p.amount}-${p.token}`;
      return !dbKeys.has(key);
    });
  }

  generateReport(
    permits: PermitData[],
    validationResults: Map<string, { matched: boolean }>
  ): ReconciliationReport {
    const matched = permits.filter((p) => {
      const key = `${p.issueNumber}-${p.commentId || "issue"}`;
      return validationResults.get(key)?.matched;
    });

    const unmatched = permits.filter((p) => {
      const key = `${p.issueNumber}-${p.commentId || "issue"}`;
      const result = validationResults.get(key);
      return result && !result.matched;
    });

    const duplicates = permits.filter((p) => p.status === "duplicate");

    return {
      totalPermits: permits.length,
      matchedOnChain: matched.length,
      unmatchedOnChain: unmatched.length,
      duplicates: duplicates.length,
      missingPayments: unmatched,
      totalValueMissing: unmatched
        .reduce((sum, p) => sum + parseFloat(p.amount), 0)
        .toFixed(2),
    };
  }

  formatReport(report: ReconciliationReport): string {
    return [
      `# Permit Reconciliation Report`,
      ``,
      `## Summary`,
      `- Total Permits: ${report.totalPermits}`,
      `- Matched On-Chain: ${report.matchedOnChain}`,
      `- Unmatched: ${report.unmatchedOnChain}`,
      `- Duplicates: ${report.duplicates}`,
      `- Total Value Missing: $${report.totalValueMissing}`,
      ``,
      `## Missing Payments`,
      ...report.missingPayments.map(
        (p) => `- #${p.issueNumber} @${p.contributor}: ${p.amount} ${p.token} (${p.repository})`
      ),
    ].join("\n");
  }
}
