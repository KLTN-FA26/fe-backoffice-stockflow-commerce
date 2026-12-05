/**
 * Báo cáo kế toán K6/K7 — API (BE `AccountingReportController`, `/reports/accounting`). Chỉ đọc. Quyền
 * `reporting-accounting` READ (JSON) / EXPORT (xlsx), phạm vi ALL; BE kiểm lại. `/export` nhận đúng bộ lọc của bảng,
 * không theo trang.
 */

import { api } from "@/lib/api/client";
import { getFile } from "@/lib/api/file-download";

import {
  accountingHomeSchema,
  ageingReportSchema,
  customerLedgerSchema,
  receiptsBookSchema,
} from "./schemas";
import { reportQuery } from "./selectors";

import type { DateRange } from "@/lib/date-range";
import type { AgeingFilter, CustomerLedgerFilter, Paging, ReceiptsBookFilter } from "./selectors";
import type { AccountingHome, AgeingReport, CustomerLedger, ReceiptsBook } from "./types";

const BASE = "/reports/accounting";
const XLSX_ACCEPT =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json";

export type AccountingReportKind = "receipts-book" | "customer-ledger" | "ageing";

export async function getAccountingHome(
  range: DateRange,
  signal?: AbortSignal,
): Promise<AccountingHome> {
  const { data } = await api.get<unknown>(`${BASE}/home`, {
    params: reportQuery({ from: range.from, to: range.to }),
    signal,
  });
  return accountingHomeSchema.parse(data);
}

export async function getReceiptsBook(
  params: ReceiptsBookFilter & Paging,
  signal?: AbortSignal,
): Promise<ReceiptsBook> {
  const { page, size, ...filter } = params;
  const { data } = await api.get<unknown>(`${BASE}/receipts-book`, {
    params: reportQuery({ ...filter }, { page, size }),
    signal,
  });
  return receiptsBookSchema.parse(data);
}

export async function getCustomerLedger(
  params: CustomerLedgerFilter & Paging,
  signal?: AbortSignal,
): Promise<CustomerLedger> {
  const { page, size, ...filter } = params;
  const { data } = await api.get<unknown>(`${BASE}/customer-ledger`, {
    params: reportQuery({ ...filter }, { page, size }),
    signal,
  });
  return customerLedgerSchema.parse(data);
}

export async function getAgeing(
  params: AgeingFilter & Paging,
  signal?: AbortSignal,
): Promise<AgeingReport> {
  const { page, size, ...filter } = params;
  const { data } = await api.get<unknown>(`${BASE}/ageing`, {
    params: reportQuery({ ...filter }, { page, size }),
    signal,
  });
  return ageingReportSchema.parse(data);
}

/** Excel của một báo cáo với ĐÚNG bộ lọc đang xem (không trang). */
export function exportAccountingReport(
  kind: AccountingReportKind,
  filter: Readonly<Record<string, string | undefined>>,
) {
  return getFile(
    `${BASE}/${kind}/export?${reportQuery(filter).toString()}`,
    `${kind}.xlsx`,
    undefined,
    XLSX_ACCEPT,
  );
}
