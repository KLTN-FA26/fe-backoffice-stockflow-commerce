"use client";

import { Download } from "lucide-react";

import { ACCOUNTING_REPORT_LABELS as L } from "@/constants/labels-accounting-report";
import { ACCOUNTING_REPORT_PERMISSIONS } from "@/constants/permissions";
import { serverErrorMessage } from "@/lib/api/error-message";
import { useCan } from "@/lib/auth/components/Can";
import { todayIso } from "@/lib/date-range";
import { formatMoney } from "@/lib/format/money";
import { DatePicker } from "@/components/shared/DatePicker";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import { useExportAccountingReport } from "../mutations";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";
import type { DateRange } from "@/lib/date-range";
import type { AccountingReportKind } from "../api";
import type { PeriodError } from "../selectors";

const LABEL = "text-ink-secondary text-[0.8125rem]";

/**
 * Câu lỗi tải chung của ba báo cáo (thiếu quyền đọc / 403 / 404). Chỉ sổ công nợ có 404 theo khách
 * (`CUSTOMER_NOT_FOUND`) nên mới truyền câu riêng; sổ thu tiền và tuổi nợ không nói "khách không tồn tại".
 */
export function reportCopy(pageTitle: string, notFoundDescription?: string): LoadErrorCopy {
  return {
    pageTitle,
    ...L.copy,
    ...(notFoundDescription ? { notFoundDescription } : {}),
  };
}

/** Câu của một kỳ không gửi được. */
export function periodErrorText(error: PeriodError): string {
  return L.period[error];
}

/** Hai ô ngày của kỳ (tính cả hai đầu, không quá hôm nay); lỗi kỳ hiện ngay dưới, 1–3 chữ. */
export function PeriodFilter({
  idPrefix,
  range,
  error,
  onFrom,
  onTo,
}: {
  idPrefix: string;
  range: DateRange;
  error: PeriodError | null;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}) {
  const today = todayIso();
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={`${idPrefix}-from`} className={LABEL}>
        {L.period.from}
      </Label>
      <DatePicker
        id={`${idPrefix}-from`}
        quickKind="past"
        value={range.from}
        max={today}
        onChange={onFrom}
        className="h-8 w-[10.5rem]"
      />
      <Label htmlFor={`${idPrefix}-to`} className={LABEL}>
        {L.period.to}
      </Label>
      <DatePicker
        id={`${idPrefix}-to`}
        quickKind="past"
        value={range.to}
        max={today}
        onChange={onTo}
        className="h-8 w-[10.5rem]"
      />
      {error && (
        <span role="alert" className="text-danger text-xs">
          {periodErrorText(error)}
        </span>
      )}
    </div>
  );
}

/**
 * "Xuất Excel" với ĐÚNG bộ lọc của bảng (không theo trang) — chỉ với `reporting-accounting:EXPORT` (UI-only, BE kiểm
 * lại). Lỗi hiện cạnh nút, không toast.
 */
export function ExportButton({
  kind,
  filter,
  disabled,
}: {
  kind: AccountingReportKind;
  filter: Readonly<Record<string, string | undefined>>;
  disabled: boolean;
}) {
  const canExport = useCan(ACCOUNTING_REPORT_PERMISSIONS.export);
  const exportFile = useExportAccountingReport();
  if (!canExport) return null;
  return (
    <span className="flex items-center gap-2">
      {exportFile.isError && (
        <span role="alert" className="text-danger text-xs">
          {serverErrorMessage(exportFile.error, {}, L.export.failed)}
        </span>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={TOOLBAR_ACTION_CLASS}
        disabled={disabled || exportFile.isPending}
        onClick={() => exportFile.mutate({ kind, filter })}
      >
        <Download className="text-dot-positive size-3.5" />
        {exportFile.isPending ? L.export.exporting : L.export.action}
      </Button>
    </span>
  );
}

/** Ô tiền của bảng báo cáo: số, đơn vị nhỏ; 0 mờ để mắt dừng ở số khác 0. */
export function ReportMoney({ amount, currency }: { amount: number; currency: string }) {
  return (
    <span className={amount === 0 ? "text-ink-tertiary" : undefined}>
      {formatMoney(amount, currency)}
    </span>
  );
}
