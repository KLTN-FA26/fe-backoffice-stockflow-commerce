"use client";

import dynamic from "next/dynamic";

import { EINVOICE_PERMISSIONS } from "@/constants/einvoice";
import { FINANCE_SECTIONS } from "@/constants/finance-report";
import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";
import { REPORTING_READ_PERMISSION } from "@/constants/reporting";
import { useFinancePeriod } from "@/hooks/use-finance-period";
import { useSectionAnchor } from "@/hooks/use-section-link";

import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { PeriodFilter } from "@/components/backoffice/PeriodFilter";
import { MoneyStat } from "@/components/shared/MoneyStat";
import { Skeleton } from "@/components/shared/Skeleton";

import { useFinanceOverview } from "../../finance-queries";
import {
  agingRows,
  installmentsHref,
  issuedInvoicesHref,
  receiptsHref,
  vehicleCostsHref,
} from "../../finance-selectors";
import { OrderStatusWidget, SalesDailyWidget, TopProductsWidget } from "../SalesWidgets";

import { AgingRows } from "./AgingRows";
import { EInvoiceBlock } from "./EInvoiceBlock";
import { FinanceCard, LoadFailed } from "./FinanceCard";
import { TopCustomersBlock } from "./TopCustomersBlock";

import type { DateRange } from "@/lib/date-range";
import type { FinanceOverview } from "../../types";

const L = FINANCE_REPORT_LABELS;

// recharts nặng → chunk riêng, chỉ nạp khi khối hiện (api-conventions §9)
const ReceivedByDayChart = dynamic(() => import("./ReceivedByDayChart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[220px] w-full" />,
});

/**
 * Năm ô số chính: phải thu còn lại, quá hạn (không gồm đợt ký), đã thu, doanh thu theo HĐĐT, chi thuê xe. Phiếu thu và hoá đơn
 * là trang của quyền khác: ai không mở được thì ô chỉ là con số.
 */
function Tiles({ overview, range }: { overview: FinanceOverview; range: DateRange }) {
  const canOpenReceipts = useCan(PAYMENT_RECEIPT_PERMISSIONS.viewPage);
  const canOpenInvoices = useCan(EINVOICE_PERMISSIONS.viewPage);
  return (
    <section
      aria-label={L.tiles.groupLabel}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      <MoneyStat
        label={L.tiles.open}
        amount={overview.open.amount}
        href={installmentsHref("OPEN")}
      />
      <MoneyStat
        label={L.tiles.overdueReceivable}
        extra={L.tiles.overdueReceivableExtra}
        amount={overview.overdueReceivable.amount}
        href={installmentsHref("OVERDUE_RECEIVABLE")}
        tone="danger"
      />
      <MoneyStat
        label={L.tiles.received}
        amount={overview.received.amount}
        href={canOpenReceipts ? receiptsHref(range) : undefined}
        tone="positive"
      />
      <MoneyStat
        label={L.tiles.revenue}
        amount={overview.revenue.amountExcludingTax}
        href={canOpenInvoices ? issuedInvoicesHref(range) : undefined}
      />
      <MoneyStat
        label={L.tiles.vehicleCost}
        amount={overview.vehicleCost.amount}
        href={vehicleCostsHref(range)}
      />
    </section>
  );
}

/** Ba khối Doanh số có sẵn, cùng kỳ với trang; KHÔNG có thẻ tổng / so kỳ trước (duyệt 05/12). Ẩn khi thiếu `reporting-reports:READ`. */
function SalesBlocks({ range }: { range: DateRange }) {
  const canRead = useCan(REPORTING_READ_PERMISSION);
  if (!canRead) return null;
  return (
    <section id={FINANCE_SECTIONS.sales} aria-label={L.sales.title} className="space-y-3">
      <h2 className="text-ink-primary text-base font-semibold">{L.sales.title}</h2>
      <SalesDailyWidget range={range} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <TopProductsWidget range={range} />
        <OrderStatusWidget />
      </div>
    </section>
  );
}

function OverviewBody({ overview, range }: { overview: FinanceOverview; range: DateRange }) {
  return (
    <>
      <Tiles overview={overview} range={range} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <FinanceCard
          title={L.receivedByDay.title}
          isPending={false}
          isError={false}
          onRetry={() => undefined}
          aside={<span className="text-ink-tertiary text-xs">{L.receivedByDay.unit}</span>}
        >
          <ReceivedByDayChart days={overview.receivedByDay} />
        </FinanceCard>
        <FinanceCard
          title={L.aging.title}
          isPending={false}
          isError={false}
          onRetry={() => undefined}
        >
          <AgingRows
            rows={agingRows(overview.aging)}
            hrefFor={(row) => installmentsHref(row.set)}
          />
        </FinanceCard>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <TopCustomersBlock />
        <EInvoiceBlock einvoices={overview.einvoices} range={range} />
      </div>
    </>
  );
}

function OverviewContent() {
  // UI-only: BE kiểm lại `reporting-finance:READ` (@RequiresPermission)
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const period = useFinancePeriod();
  const query = useFinanceOverview(period.range, canRead);
  const range = period.range;
  useSectionAnchor(FINANCE_SECTIONS.sales);
  return (
    <div className="surface-soft space-y-3">
      <h1 className="sr-only">{L.overviewTitle}</h1>
      <PeriodFilter state={period} />
      {range && query.isPending && <Skeleton className="h-[88px] w-full" aria-busy="true" />}
      {range && query.isError && <LoadFailed onRetry={() => void query.refetch()} />}
      {range && query.data && <OverviewBody overview={query.data} range={range} />}
      {range && <SalesBlocks range={range} />}
    </div>
  );
}

/**
 * Tổng quan tài chính (duyệt 05/12; BE `GET /reports/finance/overview`): một bộ lọc kỳ trên URL cho mọi khối — năm ô số chính,
 * "Đã thu theo ngày", tuổi nợ 5 nhóm, top khách theo dư nợ, hoá đơn điện tử, rồi ba khối Doanh số có sẵn cùng kỳ. Mọi con
 * số, cột, dòng bấm được sang danh sách các dòng tạo nên nó. Cổng trang: `reporting-finance:VIEW_PAGE` + `:READ`.
 */
export function FinanceOverviewView() {
  return (
    <PermissionBoundary
      permissions={[REPORTING_FINANCE_PERMISSIONS.viewPage, REPORTING_FINANCE_PERMISSIONS.read]}
      variant="list"
    >
      <OverviewContent />
    </PermissionBoundary>
  );
}
