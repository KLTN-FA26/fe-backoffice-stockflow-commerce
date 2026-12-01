import { REDELIVERY_LABELS } from "@/constants";
import { formatMoney } from "@/lib/format";

import type { RedeliveryFeeSuggestion } from "../../redelivery-schemas";

const L = REDELIVERY_LABELS.suggestion;

type Load = NonNullable<RedeliveryFeeSuggestion["withReturnedGoods"]>;

const NUMBER = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

function LoadLine({ title, load }: { title: string; load: Load }) {
  // `options[0]` là phương án được tính giá (§2.D)
  const priced = load.options[0];
  return (
    <div>
      <p className="text-ink-primary font-medium">{title}</p>
      <p className="tabular-nums">
        {L.load(load.cartons, NUMBER.format(load.volumeM3), NUMBER.format(load.weightKg))}
      </p>
      <p className="tabular-nums">
        {priced
          ? L.option(
              priced.vehicles,
              priced.name ?? priced.code ?? "—",
              priced.rentalPrice === null || priced.rentalPrice === undefined
                ? "—"
                : formatMoney(priced.rentalPrice, priced.currency ?? "VND"),
            )
          : L.noOption}
      </p>
    </div>
  );
}

/**
 * Chi tiết ước lượng (§2.D), mở ra mới thấy: tải có hàng hoàn, (giao kèm đợt sau) tải đợt sau một mình — số gợi ý là chênh
 * lệch hai phương án — và các SKU bị bỏ khỏi ước lượng. Chi phí nội bộ, chỉ back-office.
 */
export function RedeliverySuggestionDetails({
  suggestion,
}: {
  suggestion: RedeliveryFeeSuggestion;
}) {
  const { withReturnedGoods, nextBatchAlone, missing } = suggestion;
  if (!withReturnedGoods && !nextBatchAlone && missing.length === 0) return null;
  return (
    <details className="text-ink-secondary text-xs">
      <summary className="text-accent-text cursor-pointer select-none">{L.details}</summary>
      <div className="mt-1.5 space-y-2">
        {withReturnedGoods && <LoadLine title={L.withReturnedGoods} load={withReturnedGoods} />}
        {nextBatchAlone && (
          <>
            <LoadLine title={L.nextBatchAlone} load={nextBatchAlone} />
            <p>{L.differenceHint}</p>
          </>
        )}
        {missing.length > 0 && (
          <div>
            <p className="text-ink-primary font-medium">{L.missingTitle}</p>
            <ul className="space-y-0.5">
              {missing.map((item) => (
                <li key={item.sku} className="flex justify-between gap-3">
                  <span className="font-[family-name:var(--font-mono)]">{item.sku}</span>
                  <span>
                    {item.reason && item.reason !== "UNKNOWN" ? L.missing[item.reason] : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}
