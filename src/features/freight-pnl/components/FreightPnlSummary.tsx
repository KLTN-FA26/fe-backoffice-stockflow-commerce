import { Calculator, Percent, Scale, Truck, Wallet } from "lucide-react";

import { FREIGHT_PNL_LABELS } from "@/constants/labels-freight-pnl";
import { formatMoney } from "@/lib/format/money";
import { formatNumber, formatRatePercent } from "@/lib/format/number";
import { chargedLessCost } from "@/lib/pricing/freight-margin";
import { StatTile } from "@/components/shared/StatTile";

import { isLoss } from "../selectors";

import type { FreightPnlTotals } from "../types";

const T = FREIGHT_PNL_LABELS.tiles;
const vnd = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));

/**
 * Năm ô tổng của cả bộ lọc (không theo trang): thu khách, chi phí xe ước tính, thu − chi phí xe ước tính, chênh lệch so với
 * ngân sách xe và % của nó — số do BE cộng (ô "thu − chi" là hai tổng BE trừ nhau). Vòng kiểm 3 (M3): BE `margin` là
 * chênh lệch so với ngân sách, không phải lãi thực, nên không gọi là "lãi / lỗ".
 */
export function FreightPnlSummary({ totals }: { totals: FreightPnlTotals }) {
  const loss = isLoss(totals);
  const lossMark = loss ? { delta: FREIGHT_PNL_LABELS.loss, deltaDirection: "down" as const } : {};
  return (
    <section aria-label={T.title} className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <StatTile label={T.charged} value={vnd(totals.shippingFeeCharged)} icon={Wallet} mono />
      <StatTile
        label={T.vehicleCost}
        value={vnd(totals.vehicleCost)}
        icon={Truck}
        subtitle={T.vehicleBudget(vnd(totals.vehicleBudget))}
        mono
      />
      <StatTile
        label={T.chargedLessCost}
        value={vnd(chargedLessCost(totals))}
        icon={Calculator}
        subtitle={T.chargedLessCostNote}
        mono
      />
      <StatTile
        label={T.margin}
        value={vnd(totals.margin)}
        icon={Scale}
        subtitle={T.marginBase}
        mono
        {...lossMark}
      />
      <StatTile
        label={T.marginPercent}
        value={totals.marginPercent === null ? "—" : formatRatePercent(totals.marginPercent)}
        icon={Percent}
        subtitle={T.orders(formatNumber(totals.orders))}
        mono
        {...lossMark}
      />
    </section>
  );
}
