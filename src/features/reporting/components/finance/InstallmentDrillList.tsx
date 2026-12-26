"use client";

import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { CalendarClock } from "lucide-react";

import {
  FINANCE_INSTALLMENT_SETS,
  FINANCE_INSTALLMENT_SORTABLE,
  FINANCE_STORAGE_KEYS,
} from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";
import { usePagedList } from "@/hooks/use-paged-list";

import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatNumber } from "@/lib/format/number";

import { ServerTableBody } from "@/components/backoffice/ServerTableBody";
import { FilterChip, FilterSelect } from "@/components/backoffice/FilterSelect";
import { PanelLink } from "@/components/shared/QueryPanel";

import { useFinanceInstallments } from "../../finance-queries";
import { installmentListHref } from "../../finance-selectors";

import { INSTALLMENT_DRILL_COLUMNS } from "./installment-drill-columns";
import { FullMoney, INSTALLMENT_DRILL_COPY } from "./finance-shared";

import type { FinanceInstallmentSet } from "@/constants/finance-report";

const L = FINANCE_REPORT_LABELS.installments;
const PARSERS = {
  set: parseAsStringLiteral(FINANCE_INSTALLMENT_SETS).withDefault("OPEN"),
  customerId: parseAsString.withDefault(""),
  contractId: parseAsString.withDefault(""),
};
const SET_OPTIONS = FINANCE_INSTALLMENT_SETS.filter((set) => set !== "OPEN").map((value) => ({
  value,
  label: L.sets[value],
}));

function InstallmentDrillContent() {
  const router = useRouter();
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const canOpen = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.viewPage);
  const paged = usePagedList(FINANCE_STORAGE_KEYS.installmentsConfig, FINANCE_INSTALLMENT_SORTABLE);
  const [filter, setFilter] = useQueryStates(PARSERS);
  const query = useFinanceInstallments(
    {
      set: filter.set,
      customerId: filter.customerId || undefined,
      contractId: filter.contractId || undefined,
      page: paged.apiPage,
      size: paged.pageSize,
      sort: paged.apiSort,
    },
    { enabled: canRead },
  );
  const first = query.data?.items[0];
  const hasFilters = !!filter.customerId || !!filter.contractId;
  const change = (patch: {
    set?: FinanceInstallmentSet | null;
    customerId?: string | null;
    contractId?: string | null;
  }) => {
    void setFilter(patch);
    paged.resetPage();
  };
  const clearFilters = () => change({ customerId: null, contractId: null });
  const totals = query.data?.totals;
  const sameRows = canOpen ? installmentListHref(filter) : null;

  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <FilterSelect<FinanceInstallmentSet>
          id="finance-installment-set"
          label={L.setFilter}
          allLabel={L.sets.OPEN}
          value={filter.set === "OPEN" ? null : filter.set}
          options={SET_OPTIONS}
          onChange={(value) => change({ set: value && value !== "OPEN" ? value : null })}
        />
        {filter.customerId && (
          <FilterChip label={L.customerChip} onClear={() => change({ customerId: null })}>
            {first?.customerId === filter.customerId ? first.customerName : L.customerChip}
          </FilterChip>
        )}
        {filter.contractId && (
          <FilterChip label={L.contractChip} onClear={() => change({ contractId: null })}>
            {first?.contractId === filter.contractId ? first.contractNumber : L.contractChip}
          </FilterChip>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1">
          {totals && (
            <p className="text-ink-secondary text-[0.8125rem]" aria-live="polite">
              {L.totalPrefix}{" "}
              <FullMoney amount={totals.amount} className="text-ink-primary font-semibold" /> ·{" "}
              {L.totalCounts(formatNumber(totals.items), formatNumber(totals.customers))}
            </p>
          )}
          {sameRows && <PanelLink href={sameRows}>{L.openInList}</PanelLink>}
        </div>
      </div>
      <ServerTableBody
        query={query}
        canRead={canRead}
        columns={INSTALLMENT_DRILL_COLUMNS}
        rowKey={(row) => row.id}
        onRowClick={
          canOpen ? (row) => router.push(PAYMENT_ROUTES.installments.detail(row.id)) : undefined
        }
        sorting={paged.sorting}
        noun="đợt"
        errorCopy={INSTALLMENT_DRILL_COPY}
        hasFilters={hasFilters}
        onClearFilters={clearFilters}
        empty={{
          icon: <CalendarClock className="size-8" />,
          title: L.emptyTitle,
          description: L.emptyDescription,
        }}
        pageSize={paged.pageSize}
        onPageChange={paged.goToPage}
        onPageSizeChange={paged.changePageSize}
        stickyHeader
        emptyInTable
      />
    </div>
  );
}

/**
 * Các đợt đứng sau một con số của màn tài chính (`GET /reports/finance/installments`, cùng điều kiện với con số nên tổng
 * khớp ô): `?set=` chọn tập (Phải thu còn lại, Quá hạn, Đến hạn 7 ngày, 5 nhóm tuổi nợ…), `customerId` / `contractId` thu về một
 * khách / hợp đồng. Mở trang không lọc = "Tất cả" (Phải thu còn lại), mới cập nhật trước. Bấm dòng → chi tiết đợt. Tập nào
 * Đợt thanh toán lọc ra y hệt thì có đường sang đó, nơi có ô tìm và lập phiếu thu.
 */
export function InstallmentDrillList() {
  return (
    <PermissionBoundary
      permissions={[REPORTING_FINANCE_PERMISSIONS.viewPage, REPORTING_FINANCE_PERMISSIONS.read]}
      variant="list"
    >
      <InstallmentDrillContent />
    </PermissionBoundary>
  );
}
