"use client";

import { useState } from "react";
import { Download, FileText } from "lucide-react";

import { ORDER_FINANCE_LABELS, PAGE_SIZE } from "@/constants";
import { EINVOICE_LIMITS, EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { EINVOICE_SCOPE_PERMISSIONS } from "@/constants/permissions";
import { useFinancePeriod } from "@/hooks/use-finance-period";
import { saveFile } from "@/lib/api/file-download";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatMoney, formatNumber } from "@/lib/format";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PeriodFilter } from "@/components/backoffice/PeriodFilter";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { PanelState } from "@/components/shared/PanelState";
import { StatCell, StatStrip } from "@/components/shared/StatStrip";
import { Button } from "@/components/ui/button";

import { exportRegister } from "../api";
import { einvoiceErrorMessage } from "../errors";
import { useRegister } from "../queries";
import { issuedReference, registerTotals } from "../selectors";

import { EINVOICE_COPY } from "./copy";
import { REGISTER_COLUMNS } from "./register-columns";

import type { DateRange } from "@/lib/date-range";
import type { RegisterEntry } from "../types";

const R = EINVOICE_LABELS.register;
const F = ORDER_FINANCE_LABELS;
const COPY = { ...EINVOICE_COPY, pageTitle: R.pageTitle };
const money = (amount: number) => formatMoney(amount, "VND");

/** Tổng của mọi hoá đơn trong kỳ (cộng từ các dòng BE trả đủ, không phân trang), kèm số hoá đơn đã bị thay thế nằm trong đó. */
function RegisterTotals({ rows }: { rows: readonly RegisterEntry[] }) {
  const totals = registerTotals(rows);
  return (
    <section aria-label={R.summary} className="space-y-1.5">
      <StatStrip columns="grid-cols-2 lg:grid-cols-4">
        <StatCell label={R.count} value={formatNumber(rows.length)} />
        <StatCell label={F.netWithFees} value={money(totals.subtotal)} mono />
        <StatCell label={F.tax} value={money(totals.tax)} mono />
        <StatCell label={F.total} value={money(totals.grandTotal)} mono />
      </StatStrip>
      {totals.replaced > 0 && (
        <p className="text-ink-secondary text-xs">
          {R.includesReplaced(formatNumber(totals.replaced))}
        </p>
      )}
    </section>
  );
}

/** Tải CSV của kỳ đang xem; lỗi hiện ngay dưới nút. */
function ExportButton({ range }: { range: DateRange | null }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const download = async () => {
    if (!range) return;
    setBusy(true);
    setError(null);
    try {
      saveFile({ blob: await exportRegister(range), fileName: R.fileName(range.from, range.to) });
    } catch (failure: unknown) {
      setError(einvoiceErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="outline"
        className="h-8"
        disabled={!range || busy}
        onClick={() => void download()}
      >
        <Download className="size-3.5" aria-hidden /> {R.exportCsv}
      </Button>
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

function RegisterContent() {
  const canRead = useCan(EINVOICE_PERMISSIONS.read);
  const canExport = useCan(EINVOICE_PERMISSIONS.export);
  const period = useFinancePeriod({ maxDays: EINVOICE_LIMITS.registerMaxDays });
  const { range } = period;
  const query = useRegister(canRead ? range : null);

  if (!canRead) return <LoadErrorState error={null} kind="no-read" copy={COPY} />;
  const rows = query.data;
  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{R.pageTitle}</h1>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <PeriodFilter state={period} />
        {canExport && <ExportButton range={range} />}
      </div>
      {range && !rows && (
        <PanelState
          pending={query.isPending}
          failed={query.isError && einvoiceErrorMessage(query.error)}
          empty={null}
          onRetry={() => void query.refetch()}
        />
      )}
      {range && rows && (
        <>
          <RegisterTotals rows={rows} />
          <DataTable
            // Đổi kỳ thì về trang 1
            key={`${range.from}_${range.to}`}
            columns={REGISTER_COLUMNS}
            data={rows}
            rowKey={issuedReference}
            pageSize={PAGE_SIZE.xl}
            stickyHeader
            label={R.table}
            emptyState={<EmptyState icon={<FileText className="size-8" />} title={R.empty} />}
          />
        </>
      )}
    </div>
  );
}

/**
 * Bảng kê hoá đơn đã phát hành theo kỳ (BE `GET /einvoices/register`), sắp theo ký hiệu và số; xuất
 * CSV (UTF-8 có BOM) cho phần mềm kế toán với quyền `einvoices:EXPORT`. Bảng kê là của mọi khách nên cần thêm
 * `einvoices-all-customers:READ` (HOP-DONG-API-1 P-6): Sale đọc được hoá đơn của khách mình nhưng không mở bảng kê. UI-only
 * — BE kiểm lại (403).
 */
export function EInvoiceRegister() {
  return (
    <PermissionBoundary
      permissions={[EINVOICE_PERMISSIONS.viewPage, EINVOICE_SCOPE_PERMISSIONS.allCustomers]}
      variant="list"
    >
      <RegisterContent />
    </PermissionBoundary>
  );
}
