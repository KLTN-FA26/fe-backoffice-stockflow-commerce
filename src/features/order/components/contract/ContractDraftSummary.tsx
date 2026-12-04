"use client";

import { useWatch } from "react-hook-form";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import type { UseFormReturn } from "react-hook-form";
import type { ContractFormValues } from "../../sales-contract-form";
import type { SalesContract } from "../../sales-contract-schemas";

const S = CONTRACT_DRAFTING_LABELS.summary;

/**
 * Dải tóm tắt đầu form soạn (kế hoạch 2, thứ bậc thị giác): khách, tổng đơn, số đợt và hạn giao cuối — số liệu chính, chỉ
 * đọc, nền nhạt khác ô nhập; số tiền và hạn giao nổi bật.
 */
export function ContractDraftSummary({
  form,
  contract,
}: {
  form: UseFormReturn<ContractFormValues>;
  contract: Pick<SalesContract, "buyer" | "totals">;
}) {
  const schedule = useWatch({ control: form.control, name: "deliverySchedule" }) ?? [];
  const last = schedule
    .map((batch) => batch.windowEnd)
    .filter(Boolean)
    .sort()
    .at(-1);
  return (
    <dl
      aria-label={S.region}
      className="bg-bg-subtle border-border-default grid grid-cols-2 gap-x-6 gap-y-2 rounded-(--r-sm) border p-3 sm:grid-cols-4"
    >
      <div className="min-w-0">
        <dt className="text-ink-secondary text-xs">{S.customer}</dt>
        <dd className="text-ink-primary truncate text-sm font-semibold">{contract.buyer.name}</dd>
      </div>
      <div>
        <dt className="text-ink-secondary text-xs">{S.total}</dt>
        <dd className="text-ink-primary text-sm font-semibold tabular-nums">
          {formatMoney(contract.totals.totalAmount, contract.totals.currency)}
        </dd>
      </div>
      <div className="min-w-0">
        <dt className="text-ink-secondary text-xs">{S.region}</dt>
        <dd className="text-ink-primary text-sm font-semibold tabular-nums">
          {S.batches(schedule.length)}
        </dd>
      </div>
      <div className="min-w-0">
        <dt className="text-ink-secondary text-xs">{S.deadline}</dt>
        <dd className="text-ink-primary text-sm font-semibold tabular-nums">
          {last ? formatDate(last) : "—"}
        </dd>
      </div>
    </dl>
  );
}
