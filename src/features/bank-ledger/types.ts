import type { z } from "zod";

import type {
  bankLedgerChecksDto,
  bankLedgerDto,
  bankLedgerOpeningDto,
  bankLedgerRowDto,
  manualReceiptDto,
  manualReceiptPageDto,
  openingBalanceDto,
} from "./schemas";

export type BankLedger = z.infer<typeof bankLedgerDto>;
export type BankLedgerRow = z.infer<typeof bankLedgerRowDto>;
export type BankLedgerOpening = z.infer<typeof bankLedgerOpeningDto>;
export type BankLedgerChecks = z.infer<typeof bankLedgerChecksDto>;
export type ManualReceipt = z.infer<typeof manualReceiptDto>;
export type ManualReceiptPage = z.infer<typeof manualReceiptPageDto>;
export type OpeningBalance = z.infer<typeof openingBalanceDto>;

/** Số dư đầu kỳ gửi BE: `version` = `null` cho ngày chưa ai nhập, còn lại là version đã thấy. */
export interface EnterOpeningInput {
  day: string;
  balance: number;
  note: string | null;
  version: number | null;
}
