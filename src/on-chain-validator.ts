import { PermitData, OnChainPermit } from "./types";

export class OnChainValidator {
  private ethereumRpc: string;
  private gnosisRpc: string;

  constructor(ethereumRpc: string, gnosisRpc: string) {
    this.ethereumRpc = ethereumRpc;
    this.gnosisRpc = gnosisRpc;
  }

  private async getTransaction(network: "ethereum" | "gnosis", txHash: string): Promise<OnChainPermit | null> {
    const rpc = network === "ethereum" ? this.ethereumRpc : this.gnosisRpc;
    const res = await fetch(rpc, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "eth_getTransactionByHash",
        params: [txHash],
        id: 1,
      }),
    });
    const { result } = await res.json();
    if (!result) return null;

    return {
      txHash: result.hash,
      blockNumber: parseInt(result.blockNumber, 16),
      from: result.from,
      to: result.to,
      amount: parseInt(result.value, 16).toString(),
      token: "ETH",
      timestamp: 0,
    };
  }

  async validatePermit(permit: PermitData): Promise<{
    matched: boolean;
    onChainData: OnChainPermit | null;
    confidence: number;
  }> {
    if (!permit.txHash) {
      return { matched: false, onChainData: null, confidence: 0 };
    }

    const tx = await this.getTransaction(permit.network, permit.txHash);
    if (!tx) {
      return { matched: false, onChainData: null, confidence: 0.1 };
    }

    const amountMatch = Math.abs(parseFloat(tx.amount) - parseFloat(permit.amount)) < 0.01;
    return {
      matched: amountMatch,
      onChainData: tx,
      confidence: amountMatch ? 0.95 : 0.5,
    };
  }

  async validateBatch(permits: PermitData[]): Promise<Map<string, { matched: boolean; onChainData: OnChainPermit | null }>> {
    const results = new Map<string, { matched: boolean; onChainData: OnChainPermit | null }>();
    for (const permit of permits) {
      const result = await this.validatePermit(permit);
      results.set(`${permit.issueNumber}-${permit.commentId || "issue"}`, {
        matched: result.matched,
        onChainData: result.onChainData,
      });
      await new Promise((r) => setTimeout(r, 200));
    }
    return results;
  }
}
