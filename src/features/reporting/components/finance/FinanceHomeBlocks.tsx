"use client";

import { FINANCE_REPORT_LABELS } from "@/constants/labels-finance-report";
import { REPORTING_FINANCE_PERMISSIONS } from "@/constants/permissions";
import { useFinancePeriod } from "@/hooks/use-finance-period";

import { useCan } from "@/lib/auth/components/Can";
import { formatMoney } from "@/lib/format/money";

import { PeriodFilter } from "@/components/backoffice/PeriodFilter";
import { MoneyStat } from "@/components/shared/MoneyStat";
import { Skeleton } from "@/components/shared/Skeleton";

import { useFinanceOverview } from "../../finance-queries";
import {
  installmentsHref,
  overdueOnSigning,
  receiptsHref,
  unmatchedBankHref,
} from "../../finance-selectors";

import { LoadFailed } from "./FinanceCard";
import { UrgentToday } from "./UrgentToday";

import type { DateRange } from "@/lib/date-range";
import type { FinanceOverview } from "../../types";

const L = FINANCE_REPORT_LABELS.home;

/** The four cells the owner fixed (23/12). "Quá hạn" names the part the debt page leaves out, so the two figures agree. */
function MoneyCells({ overview, range }: { overview: FinanceOverview; range: DateRange }) {
  const onSigning = overdueOnSigning(overview);
  return (
    <section
      aria-label={L.cellsLabel}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <MoneyStat
        label={L.overdue}
        amount={overview.overdue.amount}
        extra={onSigning === null ? undefined : L.overdueOnSigning(formatMoney(onSigning, "VND"))}
        href={installmentsHref("OVERDUE")}
        tone="danger"
      />
      <MoneyStat
        label={L.dueSoon}
        amount={overview.dueSoon.amount}
        href={installmentsHref("DUE_SOON")}
        tone="warning"
      />
      <MoneyStat
        label={L.unmatched}
        amount={overview.unmatched.amount}
        href={unmatchedBankHref()}
        tone="info"
      />
      <MoneyStat
        label={L.received}
        amount={overview.received.amount}
        href={receiptsHref(range)}
        tone="positive"
      />
    </section>
  );
}

function Cells() {
  const period = useFinancePeriod();
  const { range } = period;
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  const query = useFinanceOverview(range, canRead);
  return (
    <>
      <PeriodFilter state={period} />
      {range && query.isPending && <Skeleton className="h-[72px] w-full" aria-busy="true" />}
      {range && query.isError && <LoadFailed onRetry={() => void query.refetch()} />}
      {range && query.data && <MoneyCells overview={query.data} range={range} />}
    </>
  );
}

/**
 * Phần tài chính của "Việc của bạn" (hồ sơ Kế toán, duyệt 05/12, 23/12 và 25/12): "Cần xử lý hôm nay" trước, rồi bộ lọc kỳ và
 * đúng bốn ô tiền (Quá hạn · Đến hạn 7 ngày tới · Đã nhận chưa khớp đợt · Đã thu trong kỳ). Đặt TRÊN các thẻ việc. Thiếu
 * `reporting-finance:READ` → ẩn hết, không gọi BE (UI-only, BE kiểm lại).
 */
export function FinanceHomeBlocks() {
  const canRead = useCan(REPORTING_FINANCE_PERMISSIONS.read);
  if (!canRead) return null;
  return (
    <div className="mb-4 space-y-3">
      <UrgentToday />
      <Cells />
    </div>
  );
}
