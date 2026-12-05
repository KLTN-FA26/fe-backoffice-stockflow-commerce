/** Sổ dòng tiền — nhập số dư đầu kỳ và xuất Excel. Lỗi hiện tại chỗ thao tác, không toast. */

import { saveFile } from "@/lib/api/file-download";
import { createMutation } from "@/lib/api/query-factory";
import { withStaleRefetch } from "@/lib/api/stale-refetch";

import { enterOpeningBalance, exportBankLedger } from "./api";
import { bankLedgerKeys } from "./queries";

import type { DateRange } from "@/lib/date-range";
import type { EnterOpeningInput, OpeningBalance } from "./types";

/** Nhập số dư làm đổi số dư đầu / cuối kỳ và số dư từng dòng → tải lại cả sổ lẫn danh sách số dư. */
export const useEnterOpeningBalance = withStaleRefetch(
  createMutation<EnterOpeningInput, OpeningBalance>(enterOpeningBalance, {
    invalidate: [bankLedgerKeys.all],
    showErrorToast: false,
  }),
  [bankLedgerKeys.all],
);

export const useExportBankLedger = createMutation(
  (input: { range: DateRange; fallbackName: string }) =>
    exportBankLedger(input.range, input.fallbackName),
  { onSuccess: saveFile, showErrorToast: false },
);
