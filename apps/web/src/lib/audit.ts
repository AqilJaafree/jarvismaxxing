export interface AuditEntry {
  mandateId: string;
  item: string;
  amountUsd: number;
  txSig: string;
  at: string;
}

export class AuditLog {
  private entries: AuditEntry[] = [];
  append(e: Omit<AuditEntry, "at">): AuditEntry {
    const entry = { ...e, at: new Date().toISOString() };
    this.entries.push(entry);
    return entry;
  }
  all(): AuditEntry[] { return [...this.entries]; }
}
