import { cn } from "cn";

import { DELIVERY_SCHEDULE_LABELS as L } from "@/constants";
import { DOC_CELL } from "@/components/shared/DocumentTable";

import { formatWindowRange, isWindowMoved } from "../../delivery-window-rules";

import type { DeliveryBatch } from "../../delivery-batch-api";

/** The day the batch is held to; the contract's own day under it once the two differ. */
export function BatchDeadline({ batch }: { batch: DeliveryBatch }) {
  return (
    <>
      <span className={cn("font-medium", batch.late ? "text-danger" : "text-ink-primary")}>
        {formatWindowRange(batch.windowStart, batch.windowEnd)}
      </span>
      {batch.late && (
        <span title={L.lateHint} className="text-danger block text-xs leading-5 font-medium">
          {L.late}
        </span>
      )}
      {isWindowMoved(batch) && (
        <span className={DOC_CELL.sub}>
          <span className="block">{L.moved}</span>
          <span>
            {L.contractWindow(
              formatWindowRange(batch.contractWindowStart, batch.contractWindowEnd),
            )}
          </span>
        </span>
      )}
    </>
  );
}

/** Every SKU of the batch with the cartons already held for it. */
export function BatchCartons({ lines }: Pick<DeliveryBatch, "lines">) {
  if (lines.length === 0) return <span className={DOC_CELL.empty}>{L.noLines}</span>;
  return (
    <ul aria-label={L.cartonsHeader} className="space-y-1.5">
      {lines.map((line) => (
        <li key={line.orderLineId}>
          <span className={cn(DOC_CELL.code, "text-ink-primary text-[0.8125rem] break-words")}>
            {line.sku ?? "—"}
          </span>
          <span className={cn(DOC_CELL.sub, "mt-0")}>
            {L.cartons(line.heldCartons, line.cartons)}
          </span>
        </li>
      ))}
    </ul>
  );
}
