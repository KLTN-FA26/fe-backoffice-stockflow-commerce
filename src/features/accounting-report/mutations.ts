/** Báo cáo kế toán — xuất Excel (chỉ đọc: không invalidate; lỗi hiện tại chỗ nút, không toast). */

import { saveFile } from "@/lib/api/file-download";
import { createMutation } from "@/lib/api/query-factory";

import { exportAccountingReport } from "./api";

import type { AccountingReportKind } from "./api";

export const useExportAccountingReport = createMutation(
  (input: { kind: AccountingReportKind; filter: Readonly<Record<string, string | undefined>> }) =>
    exportAccountingReport(input.kind, input.filter),
  { onSuccess: saveFile, showErrorToast: false },
);
