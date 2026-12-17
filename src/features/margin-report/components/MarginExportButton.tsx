"use client";

import { Download } from "lucide-react";

import { localizedServerErrorMessage } from "@/lib/api/error-message";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";
import { useExportMarginRows } from "../mutations";

import type { MarginFilter } from "../selectors";

const E = MARGIN_REPORT_LABELS.export;

/**
 * "Xuất Excel" — cả bộ lọc đang xem của cơ sở đang chọn (không theo trang). BE: `reporting-margins:READ` (resource không có
 * EXPORT), 422 `EXPORT_TOO_LARGE` quá 50.000 dòng — câu lỗi của BE hiện cạnh nút.
 */
export function MarginExportButton({
  filter,
  disabled,
}: {
  filter: MarginFilter;
  disabled: boolean;
}) {
  const exportFile = useExportMarginRows();
  return (
    <span className="flex items-center gap-2">
      {exportFile.isError && (
        <span role="alert" className="text-danger text-xs">
          {localizedServerErrorMessage(exportFile.error, {}, E.failed)}
        </span>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={TOOLBAR_ACTION_CLASS}
        disabled={disabled || exportFile.isPending}
        onClick={() => exportFile.mutate({ filter, fallbackName: E.fallbackName[filter.basis] })}
      >
        <Download className="text-dot-positive size-3.5" />
        {exportFile.isPending ? E.exporting : E.action}
      </Button>
    </span>
  );
}
