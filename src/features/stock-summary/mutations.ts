/** Xuất–nhập–tồn — xuất Excel (chỉ đọc: không invalidate; lỗi hiện tại chỗ nút, không toast). */

import { createMutation } from "@/lib/api/query-factory";
import { saveFile } from "@/lib/api/file-download";

import { exportStockSummary } from "./api";

import type { StockSummaryFilter } from "./selectors";

export const useExportStockSummary = createMutation(
  (input: { filter: StockSummaryFilter; fallbackName: string }) =>
    exportStockSummary(input.filter, input.fallbackName),
  { onSuccess: saveFile, showErrorToast: false },
);
