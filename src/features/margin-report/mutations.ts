/** Báo cáo biên — xuất Excel (chỉ đọc: không invalidate; lỗi hiện tại chỗ nút, không toast). */

import { createMutation } from "@/lib/api/query-factory";
import { saveFile } from "@/lib/api/file-download";

import { exportMarginRows } from "./api";

import type { MarginFilter } from "./selectors";

export const useExportMarginRows = createMutation(
  (input: { filter: MarginFilter; fallbackName: string }) =>
    exportMarginRows(input.filter, input.fallbackName),
  { onSuccess: saveFile, showErrorToast: false },
);
