import { ORDER_SHIPPING_WAREHOUSE_LABELS } from "@/constants";
import { ToneDot } from "@/components/shared/column-helpers";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { cartonTotals, holdOutcome } from "../../shipping-warehouse-rules";

import type { ReactNode } from "react";
import type { ShippingCoverage } from "../../shipping-warehouse-schemas";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.coverage;

/** Câu kết luận theo kết quả giữ hàng: đủ → quản lý kho release được; thiếu → phần còn lại giữ tiếp khi hàng nhập kho. */
function Outcome({ coverage }: { coverage: ShippingCoverage }) {
  const outcome = holdOutcome(coverage);
  const { held, cartons } = cartonTotals(coverage.lines);
  if (outcome === "full")
    return (
      <span title={L.fullHint}>
        <ToneDot tone="positive" label={L.full} />
      </span>
    );
  if (outcome === "partial")
    return (
      <span title={L.partialHint}>
        <ToneDot tone="warning" label={L.partial(held, cartons)} />
      </span>
    );
  return (
    <span title={L.nothingHint}>
      <ToneDot tone="neutral" label={L.nothing} />
    </span>
  );
}

/** Names at the left, cartons at the right, no frame of its own. */
function Breakdown({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h4 className="text-ink-secondary mb-1 text-xs font-medium">{title}</h4>
      <ul className="space-y-1 text-[0.8125rem] font-normal">{children}</ul>
    </div>
  );
}

/**
 * Tình trạng giữ hàng của đơn ở kho xuất (docs 17 §4.2 bước 3): kết luận chung; `detailed` thì thêm số thùng đã giữ theo
 * từng dòng hàng và — với đơn có lịch giao — theo từng đợt giao (đợt sớm nhất được giữ trước).
 */
export function CoverageSummary({
  coverage,
  detailed,
}: {
  coverage: ShippingCoverage;
  detailed: boolean;
}) {
  return (
    <>
      <div className="mt-1">
        <Outcome coverage={coverage} />
      </div>
      {detailed && coverage.lines.length > 0 && (
        <div className="mt-2 grid max-w-3xl grid-cols-1 gap-x-10 gap-y-3 @min-[56rem]/sheet:grid-cols-2">
          <Breakdown title={L.lines}>
            {coverage.lines.map((line) => (
              <li key={line.lineId} className="flex justify-between gap-3">
                <span className={`${FACT_CODE_CLASS} min-w-0 truncate`}>{line.sku}</span>
                <span className="shrink-0">{L.lineHeld(line.heldCartons, line.cartons)}</span>
              </li>
            ))}
          </Breakdown>
          {coverage.batches.length > 1 && (
            <Breakdown title={L.batches}>
              {coverage.batches.map((batch) => (
                <li key={batch.seq} className="flex justify-between gap-3">
                  <span>{L.batchTitle(batch.seq)}</span>
                  <span className="shrink-0">
                    {batch.fullyHeld ? L.batchFull : L.batchShort(cartonTotals(batch.lines).short)}
                  </span>
                </li>
              ))}
            </Breakdown>
          )}
        </div>
      )}
    </>
  );
}
