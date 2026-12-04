"use client";

import { useWatch } from "react-hook-form";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { formatMoney } from "@/lib/format/money";
import { formatPercent } from "@/lib/format/number";
import { Notice } from "@/components/shared/Notice";

import { cartonMismatches, planCoverage } from "../../contract-draft";
import { cartonGaps, planTotal } from "../../sales-contract-rules";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";
import type { Order } from "../../types";

const H = CONTRACT_DRAFTING_LABELS.hints;

/**
 * Nhắc do FE tự tính trên form đang sửa (kế hoạch 2, ràng buộc an toàn): lịch thanh toán đủ bao nhiêu % tổng đơn, số
 * thùng các đợt so với đơn. CHỈ để nhắc — không khoá Lưu hay Gửi; chỉ BE (`send-readiness`) khoá nút Gửi.
 */
export function ContractDraftHints({
  form,
  lines,
  totalWithTax,
  currency,
}: {
  form: UseFormReturn<ContractFormValues>;
  lines: readonly Order["lines"][number][];
  totalWithTax: number;
  currency: string;
}) {
  const [plan, schedule] = useWatch({
    control: form.control,
    name: ["paymentPlan", "deliverySchedule"],
  });
  const coverage = planCoverage(planTotal(plan ?? [], totalWithTax), totalWithTax);
  const cartons = cartonMismatches(cartonGaps(lines, schedule ?? []));
  if (!coverage && cartons.length === 0) return null;
  const money = (amount: number) => formatMoney(Math.abs(amount), currency);
  const percent = (value: number) => {
    const rounded = Math.round(value * 10) / 10;
    return formatPercent(rounded / 100, Number.isInteger(rounded) ? 0 : 1);
  };
  return (
    <Notice tone="info">
      <div className="space-y-0.5">
        <p className="font-medium">{H.title}</p>
        <ul className="list-disc space-y-0.5 pl-5">
          {coverage && (
            <li>
              {coverage.diff < 0
                ? H.planShort(
                    percent(coverage.percent),
                    `${percent(100 - coverage.percent)} (${money(coverage.diff)})`,
                  )
                : H.planOver(percent(coverage.percent), money(coverage.diff))}
            </li>
          )}
          {cartons.map((gap) => (
            <li key={gap.orderLineId}>{H.cartons(gap.sku, gap.scheduled, gap.ordered)}</li>
          ))}
        </ul>
      </div>
    </Notice>
  );
}
