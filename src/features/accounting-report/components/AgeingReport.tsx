"use client";

import { parseAsString, useQueryStates } from "nuqs";
import { Hourglass } from "lucide-react";

import { CUSTOMER_PERMISSIONS } from "@/constants";
import { ACCOUNTING_REPORT_LABELS } from "@/constants/labels-accounting-report";
import { ACCOUNTING_REPORT_PERMISSIONS } from "@/constants/permissions";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { usePagedList } from "@/hooks/use-paged-list";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";
import { StatCell, StatStrip } from "@/components/shared/StatStrip";

import { useAgeing, useAgeingRows } from "../queries";

import { ExportButton, ReportMoney, reportCopy } from "./ReportParts";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { AgeingFilter, Paging } from "../selectors";
import type { AgeingRow } from "../types";

const L = ACCOUNTING_REPORT_LABELS.ageing;
const B = ACCOUNTING_REPORT_LABELS.buckets;
const NO_SORT = new Set<string>();
const PARSERS = { customerId: parseAsString };

/** Các cột tiền theo đúng thứ tự Excel của BE. */
const MONEY_COLUMNS = [
  ["notYetDue", B.notYetDue],
  ["overdue1To30", B.d1to30],
  ["overdue31To60", B.d31to60],
  ["overdue61To90", B.d61to90],
  ["overdueOver90", B.over90],
  ["signingUnpaid", L.columns.signingUnpaid],
  ["signingOverdue", L.columns.signingOverdue],
  ["totalOwed", L.columns.totalOwed],
] as const;

const COLUMNS: ColumnDef<AgeingRow>[] = [
  {
    key: "customer",
    header: L.columns.customer,
    cell: (row) =>
      row.customerId ? (
        <CustomerName id={row.customerId} name={row.customerName} code={row.customerCode} />
      ) : (
        "—"
      ),
  },
  ...MONEY_COLUMNS.map(([key, header]): ColumnDef<AgeingRow> => ({
    key,
    header,
    align: "right",
    cell: (row) =>
      key === "totalOwed" ? (
        <span className="font-semibold">{formatMoney(row[key], row.currency)}</span>
      ) : (
        <ReportMoney amount={row[key]} currency={row.currency} />
      ),
  })),
];

const TABLE_COLUMNS = moneyTableColumns(COLUMNS);

/** Tổng của MỌI khách khớp lọc (không theo trang): năm nhóm tuổi và tổng nợ, mỗi tiền tệ một dải. */
function AgeingTotals({ params, enabled }: { params: AgeingFilter & Paging; enabled: boolean }) {
  const report = useAgeing(params, enabled);
  const data = report.data;
  if (!data) return null;
  return (
    <div className="mb-3 space-y-2">
      <p className="text-ink-secondary text-sm">{L.asOf(formatDate(data.asOf))}</p>
      {data.totals.map((total) => (
        <StatStrip key={total.currency} columns="grid-cols-6">
          {[...MONEY_COLUMNS.slice(0, 5), MONEY_COLUMNS[7]].map(([key, label]) => (
            <StatCell
              key={key}
              label={label}
              mono
              tone={key === "totalOwed" ? "info" : key === "notYetDue" ? "neutral" : "warning"}
              value={formatMoney(total[key], total.currency)}
            />
          ))}
        </StatStrip>
      ))}
    </div>
  );
}

function ReportContent() {
  const canRead = useCan(ACCOUNTING_REPORT_PERMISSIONS.read);
  const canPickCustomer = useCan(CUSTOMER_PERMISSIONS.read);
  const paged = usePagedList(STORAGE_KEYS.adminAgeingConfig, NO_SORT);
  const [q, setQ] = useQueryStates(PARSERS);
  const filter: AgeingFilter = { customerId: q.customerId || undefined };
  const setCustomer = (value: string) => {
    void setQ({ customerId: value || null });
    paged.resetPage();
  };
  const params = { ...filter, page: paged.apiPage, size: paged.pageSize };
  const rows = useAgeingRows(params, canRead);

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {canPickCustomer && (
            <CustomerPicker
              mode="filter"
              idPrefix="ageing"
              value={q.customerId ?? ""}
              onChange={setCustomer}
            />
          )}
          <div className="ml-auto">
            <ExportButton kind="ageing" filter={{ ...filter }} disabled={!canRead} />
          </div>
        </div>
      )}
      <AgeingTotals params={params} enabled={canRead} />
      <ServerTableBody
        query={rows}
        canRead={canRead}
        columns={TABLE_COLUMNS}
        rowKey={(row) => `${row.customerId ?? ""}|${row.currency}`}
        noun={L.noun}
        errorCopy={reportCopy(L.pageTitle)}
        hasFilters={!!q.customerId}
        onClearFilters={() => setCustomer("")}
        empty={{
          icon: <Hourglass className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={paged.pageSize}
        onPageChange={paged.goToPage}
        onPageSizeChange={paged.changePageSize}
        stickyHeader
      />
    </div>
  );
}

/**
 * Tuổi nợ (K7, BE `GET /reports/accounting/ageing`): khách đang nợ hôm nay theo năm nhóm tuổi, nợ / quá hạn đợt ký và
 * tổng nợ (K3) — BE tính lại đúng bằng hàm của báo cáo công nợ, không có công thức thứ hai. "Xuất Excel" cùng bộ lọc.
 */
export function AgeingReport() {
  return (
    <PermissionBoundary
      permissions={[ACCOUNTING_REPORT_PERMISSIONS.viewPage, ACCOUNTING_REPORT_PERMISSIONS.read]}
      variant="list"
    >
      <ReportContent />
    </PermissionBoundary>
  );
}
