"use client";

import { cn } from "cn";

import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { StatusTag } from "@/components/shared/StatusTag";

import { MARGIN_REPORT_LABELS } from "@/constants/labels-margin-report";

import { MONO, Money, Percent, ZoneTag } from "./parts";

import type { MarginLine, MarginTier } from "../types";

const L = MARGIN_REPORT_LABELS;
const D = L.drawer;
const FACT = "flex flex-col gap-0.5";
const FACT_LABEL = "text-ink-tertiary text-xs";

/** Ai duyệt giá dưới sàn, khi nào, vì sao. */
function ApprovalNote({ approval }: { approval: NonNullable<MarginTier["approval"]> }) {
  return (
    <p className="text-ink-secondary text-xs">
      {D.approvedBy(
        approval.approvedByName ?? L.none,
        approval.approvedAt ? formatDateTime(approval.approvedAt) : L.none,
      )}
      {approval.reason ? ` · ${approval.reason}` : ""}
    </p>
  );
}

/** Sàn / đề xuất của giá đã gửi (vắng khi lúc gửi chưa có khung). */
function BandFacts({ tier }: { tier: MarginTier }) {
  return (
    <>
      {tier.floorUnitPrice != null && (
        <span className="text-ink-tertiary text-xs">
          {D.floor} <Money amount={tier.floorUnitPrice} />
        </span>
      )}
      {tier.suggestedUnitPrice != null && (
        <span className="text-ink-tertiary text-xs">
          {D.suggested} <Money amount={tier.suggestedUnitPrice} />
        </span>
      )}
    </>
  );
}

/** Một mức "từ N thùng" của báo giá cũ (chỉ đọc): giá / vốn, sàn / đề xuất, biên, vùng, ai duyệt. */
function TierRow({ tier }: { tier: MarginTier }) {
  return (
    <li className="flex flex-col gap-1 py-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
        <span className="text-ink-secondary">{D.fromCartons(formatNumber(tier.minCartons))}</span>
        <Money amount={tier.unitPrice} />
        <span className="text-ink-tertiary text-xs">
          {D.unitCost} <Money amount={tier.unitCost} />
        </span>
        <BandFacts tier={tier} />
        <Percent value={tier.marginOnCostPercent} />
        <ZoneTag zone={tier.zone} />
        {tier.applied && <StatusTag>{D.applied}</StatusTag>}
      </div>
      {tier.approval && <ApprovalNote approval={tier.approval} />}
    </li>
  );
}

/**
 * Một dòng hàng của chứng từ: một giá vốn một cái (từ 18/12/2026 báo giá theo yêu cầu, mỗi dòng một giá) — sàn, đề xuất
 * và người duyệt của giá đó đi ngay dưới số liệu. Báo giá cũ có nhiều mức "từ N thùng" vẫn hiện danh sách mức, chỉ đọc.
 * Dòng thu lại (phiếu bổ sung) có tiền âm.
 */
export function MarginLineBlock({ line }: { line: MarginLine }) {
  const single = line.tiers.length === 1 ? line.tiers[0] : undefined;
  return (
    <li className="py-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className={cn(MONO, "text-ink-primary font-medium")}>{line.sku}</span>
        {line.productTypeName && (
          <span className="text-ink-tertiary text-xs">{line.productTypeName}</span>
        )}
        <ZoneTag zone={line.zone} />
        {line.reversal && <StatusTag tone="warning">{D.reversal}</StatusTag>}
      </div>
      <div className="grid grid-cols-3 gap-3 text-[0.8125rem] lg:grid-cols-6">
        <span className={FACT}>
          <span className={FACT_LABEL}>{D.cartons}</span>
          <span className={MONO}>{formatNumber(line.cartons)}</span>
        </span>
        <span className={FACT}>
          <span className={FACT_LABEL}>{D.unitPrice}</span>
          <Money amount={line.unitPrice} />
        </span>
        <span className={FACT}>
          <span className={FACT_LABEL}>{D.unitCost}</span>
          <Money amount={line.unitCost} />
        </span>
        <span className={FACT}>
          <span className={FACT_LABEL}>{L.columns.revenue}</span>
          <Money amount={line.revenue} />
        </span>
        <span className={FACT}>
          <span className={FACT_LABEL}>{L.columns.margin}</span>
          <Money amount={line.marginAmount} />
        </span>
        <span className={FACT}>
          <span className={FACT_LABEL}>{L.columns.marginOnCost}</span>
          <Percent value={line.marginOnCostPercent} />
        </span>
      </div>
      {single && (
        <div className="mt-2 flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <BandFacts tier={single} />
          </div>
          {single.approval && <ApprovalNote approval={single.approval} />}
        </div>
      )}
      {line.tiers.length > 1 && (
        <div className="mt-2">
          <p className={FACT_LABEL}>{D.tiers}</p>
          <ul className="divide-y divide-(--table-line)">
            {line.tiers.map((tier) => (
              <TierRow key={tier.minCartons} tier={tier} />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
