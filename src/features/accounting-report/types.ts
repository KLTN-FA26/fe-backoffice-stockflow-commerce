import type { z } from "zod";
import type {
  accountingHomeSchema,
  ageingReportSchema,
  ageingRowSchema,
  cashFlowSchema,
  customerLedgerSchema,
  debtEventSchema,
  ledgerRowSchema,
  overdueBucketsSchema,
  receiptsBookRowSchema,
  receiptsBookSchema,
} from "./schemas";

export type AccountingHome = z.infer<typeof accountingHomeSchema>;
export type CashFlow = z.infer<typeof cashFlowSchema>;
export type OverdueBuckets = z.infer<typeof overdueBucketsSchema>;
export type ReceiptsBook = z.infer<typeof receiptsBookSchema>;
export type ReceiptsBookRow = z.infer<typeof receiptsBookRowSchema>;
export type CustomerLedger = z.infer<typeof customerLedgerSchema>;
export type LedgerRow = z.infer<typeof ledgerRowSchema>;
export type DebtEvent = z.infer<typeof debtEventSchema>;
export type AgeingReport = z.infer<typeof ageingReportSchema>;
export type AgeingRow = z.infer<typeof ageingRowSchema>;
