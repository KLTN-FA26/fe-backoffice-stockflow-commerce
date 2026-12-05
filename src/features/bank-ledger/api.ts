/** Sổ dòng tiền — API (BE `/bank-ledger`, quyền `payment-bank-ledger`). Parse tại biên; BE kiểm lại quyền. */

import { BANK_LEDGER_API as API, BANK_LEDGER_XLSX_ACCEPT } from "@/constants/bank-ledger";

import { api } from "@/lib/api/client";
import { getFile } from "@/lib/api/file-download";

import {
  bankLedgerDto,
  manualReceiptPageDto,
  openingBalanceDto,
  openingBalanceListDto,
} from "./schemas";

import type { DateRange } from "@/lib/date-range";
import type { BankLedger, EnterOpeningInput, ManualReceiptPage, OpeningBalance } from "./types";

/** `GET /bank-ledger?from&to` — số dư đầu / cuối kỳ, tiền vào / ra, từng giao dịch, bốn phép đối chiếu. */
export async function fetchBankLedger(range: DateRange, signal?: AbortSignal): Promise<BankLedger> {
  const { data } = await api.get<unknown>(API.ledger, { params: { ...range }, signal });
  return bankLedgerDto.parse(data);
}

/** `GET /bank-ledger/manual-receipts` — phiếu thu tay trong kỳ (số dòng và tổng bằng ô đối chiếu 4). */
export async function listManualReceipts(
  params: DateRange & { page: number; size: number },
  signal?: AbortSignal,
): Promise<ManualReceiptPage> {
  const { data } = await api.get<unknown>(API.manualReceipts, { params: { ...params }, signal });
  return manualReceiptPageDto.parse(data);
}

/** `GET /bank-ledger/openings` — các số dư Kế toán đã nhập, ngày mới nhất trước (để biết `version` khi nhập lại). */
export async function listOpeningBalances(signal?: AbortSignal): Promise<OpeningBalance[]> {
  const { data } = await api.get<unknown>(API.openings, { signal });
  return openingBalanceListDto.parse(data);
}

/** `PUT /bank-ledger/openings/{day}` — nhập số dư đầu ngày; nhập lại cùng ngày thì thay (kèm version đã thấy). */
export async function enterOpeningBalance(input: EnterOpeningInput): Promise<OpeningBalance> {
  const { data } = await api.put<unknown>(API.opening(input.day), {
    balance: input.balance,
    note: input.note,
    version: input.version,
  });
  return openingBalanceDto.parse(data);
}

/** Excel của kỳ (`payment-bank-ledger:EXPORT`). */
export function exportBankLedger(range: DateRange, fallbackName: string) {
  const query = new URLSearchParams({ from: range.from, to: range.to });
  return getFile(
    `${API.export}?${query.toString()}`,
    fallbackName,
    undefined,
    BANK_LEDGER_XLSX_ACCEPT,
  );
}
