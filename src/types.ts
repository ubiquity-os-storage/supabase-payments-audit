export interface PermitData {
  issueNumber: number;
  commentId?: number;
  repository: string;
  contributor: string;
  amount: string;
  token: string;
  txHash?: string;
  network: "ethereum" | "gnosis";
  createdAt: string;
  status: "pending" | "paid" | "failed" | "duplicate";
}

export interface OnChainPermit {
  txHash: string;
  blockNumber: number;
  from: string;
  to: string;
  amount: string;
  token: string;
  timestamp: number;
}

export interface ReconciliationReport {
  totalPermits: number;
  matchedOnChain: number;
  unmatchedOnChain: number;
  duplicates: number;
  missingPayments: PermitData[];
  totalValueMissing: string;
}

export interface SupabasePermit {
  id: string;
  issue_number: number;
  contributor_id: string;
  amount: string;
  token: string;
  network: string;
  tx_hash: string | null;
  status: string;
  created_at: string;
}
