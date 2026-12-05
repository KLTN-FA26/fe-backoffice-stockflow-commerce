import { formatMoney } from "@/lib/format/money";

const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/**
 * One shipping fee as the server stored it (the draft's, or the one a send recorded). The vehicle budget and the fee's
 * difference from it were dropped on 2026-12-05 (owner decision): the fee by distance × m³ is the only reference.
 */
export function ShippingFeeFact({ feeLabel, fee }: { feeLabel: string; fee: number | null }) {
  const vnd = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-[0.8125rem]">
      <dt className="text-ink-secondary">{feeLabel}</dt>
      <dd className={`text-ink-primary text-right font-medium ${MONO}`}>{vnd(fee)}</dd>
    </dl>
  );
}
