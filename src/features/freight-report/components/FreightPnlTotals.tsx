"use client";

import { Banknote, Scale, Truck } from "lucide-react";

import { FREIGHT_REPORT_LABELS } from "@/constants/labels-freight";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { StatCell, StatStrip } from "@/components/shared/StatStrip";

import { marginPercentText, marginTone } from "../selectors";

import type { FreightPnlTotals as Totals } from "../types";

const T = FREIGHT_REPORT_LABELS.totals;
/** Tông icon của ô chênh lệch: lỗ đỏ, lãi xanh, hoà trung tính (số vẫn màu ink — StatStrip). */
const ICON_TONE = { danger: "danger", positive: "positive", neutral: "neutral" } as const;

/**
 * Tổng của kỳ (VC-15, §1.12): phí thu khách đã phân bổ cho các thùng đi trong kỳ, cước đã đặt của các chuyến rời kho,
 * chênh lệch và %, số đơn / chuyến, chuyến chưa có giá (không tính cước) và trong đó chuyến hãng không báo giá (review fix
 * 2026-12-01). BE cộng chưa làm tròn rồi làm tròn
 * một lần — có thể lệch tổng các dòng tối đa 1 đồng mỗi dòng.
 */
export function FreightPnlTotals({ totals }: { totals: Totals }) {
  const money = (amount: number) => formatMoney(amount, "VND");
  return (
    <StatStrip columns="grid-cols-2 md:grid-cols-4 xl:grid-cols-8" className="mb-3">
      <StatCell
        label={T.feeAllocated}
        value={money(totals.feeAllocated)}
        icon={Banknote}
        tone="info"
        mono
      />
      <StatCell label={T.cost} value={money(totals.cost)} icon={Truck} tone="warning" mono />
      <StatCell
        label={T.margin}
        value={money(totals.margin)}
        icon={Scale}
        tone={ICON_TONE[marginTone(totals.margin)]}
        mono
      />
      <StatCell label={T.marginPercent} value={marginPercentText(totals.marginPercent)} />
      <StatCell label={T.orders} value={formatNumber(totals.orders)} />
      <StatCell label={T.loads} value={formatNumber(totals.loads)} />
      <StatCell label={T.unpricedLoads} value={formatNumber(totals.unpricedLoads)} />
      <StatCell
        label={T.priceUnavailableLoads}
        value={formatNumber(totals.priceUnavailableLoads)}
      />
    </StatStrip>
  );
}
