"use client";

import { FREIGHT_REPORT_LABELS } from "@/constants/labels-freight";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { MARGIN_TEXT_CLASS, marginPercentText, marginTone } from "../selectors";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { FreightPnlRow } from "../types";

const C = FREIGHT_REPORT_LABELS.columns;
const L = FREIGHT_REPORT_LABELS;
const DASH = "—";
const MONEY = "font-[family-name:var(--font-mono)] tabular-nums whitespace-nowrap";

const money = (amount: number) => formatMoney(amount, "VND");

/**
 * Năm cột của báo cáo (§3.5, không cần ẩn hiện cột): đơn (khách, số chuyến · thùng bên dưới), phí phân bổ cho kỳ (phí cả
 * đơn bên dưới), cước (chuyến chưa có giá bên dưới), chênh lệch tô theo lãi / lỗ (% bên dưới), cách chia.
 */
export const FREIGHT_PNL_COLUMNS: ColumnDef<FreightPnlRow>[] = [
  {
    key: "order",
    header: C.order,
    cell: (row) => (
      <span className="flex flex-col">
        <span className="font-[family-name:var(--font-mono)] whitespace-nowrap">
          {row.orderNumber ?? DASH}
        </span>
        <span className="text-ink-tertiary text-xs">{row.customerName ?? DASH}</span>
        <span className="text-ink-tertiary text-xs tabular-nums">
          {L.loadsAndCartons(formatNumber(row.loads), formatNumber(row.cartons))}
        </span>
      </span>
    ),
  },
  {
    key: "feeAllocated",
    header: C.feeAllocated,
    align: "right",
    cell: (row) => (
      <span className="flex flex-col items-end">
        <span className={MONEY}>{money(row.feeAllocated)}</span>
        <span className="text-ink-tertiary text-xs whitespace-nowrap">
          {L.orderFee(money(row.fee))}
        </span>
      </span>
    ),
  },
  {
    key: "cost",
    header: C.cost,
    align: "right",
    cell: (row) => (
      <span className="flex flex-col items-end">
        <span className={MONEY}>{money(row.cost)}</span>
        {row.unpricedLoads > 0 && (
          <span className="text-warning-ink text-xs">{L.unpricedRow(row.unpricedLoads)}</span>
        )}
        {row.priceUnavailableLoads > 0 && (
          <span className="text-warning-ink text-xs">
            {L.priceUnavailableRow(row.priceUnavailableLoads)}
          </span>
        )}
      </span>
    ),
  },
  {
    key: "margin",
    header: C.margin,
    align: "right",
    cell: (row) => (
      <span className="flex flex-col items-end">
        <span className={`${MONEY} font-medium ${MARGIN_TEXT_CLASS[marginTone(row.margin)]}`}>
          {money(row.margin)}
        </span>
        <span className="text-ink-tertiary text-xs tabular-nums">
          {marginPercentText(row.marginPercent)}
        </span>
      </span>
    ),
  },
  {
    key: "basis",
    header: C.basis,
    cell: (row) => (
      <span className="flex flex-col text-xs">
        <span>{L.weightBasis[row.weightBasis]}</span>
        <span className="text-ink-tertiary">{L.shareBasis[row.shareBasis]}</span>
      </span>
    ),
  },
];
