import { QUOTE_SHIPPING_BUDGET_LABELS as B } from "@/constants/labels-quote-shipping";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/**
 * The fee against its budget (VC-2, HOP-DONG-API shipping-fee-2026-12-01 §1.6): `F`, `B`, `D = F − B` and `D%` as the
 * server computed and stored them — shown, never blocking.
 */
export function FeeDifferenceFacts({
  feeLabel,
  fee,
  budget,
  difference,
  differencePercent,
}: {
  feeLabel: string;
  fee: number | null;
  budget: number | null;
  difference: number | null;
  differencePercent: number | null;
}) {
  const vnd = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-[0.8125rem]">
      <dt className="text-ink-secondary">{feeLabel}</dt>
      <dd className={`text-ink-primary text-right font-medium ${MONO}`}>{vnd(fee)}</dd>
      <dt className="text-ink-secondary">{B.surcharge.budget}</dt>
      <dd className={`text-right ${MONO}`}>
        {budget === null ? B.surcharge.noBudget : vnd(budget)}
      </dd>
      {difference !== null && (
        <>
          <dt className="text-ink-secondary">{B.surcharge.difference}</dt>
          <dd className={`text-right ${MONO}`}>
            {vnd(difference)}
            {differencePercent !== null && ` (${formatRatePercent(differencePercent)})`}
          </dd>
        </>
      )}
    </dl>
  );
}
