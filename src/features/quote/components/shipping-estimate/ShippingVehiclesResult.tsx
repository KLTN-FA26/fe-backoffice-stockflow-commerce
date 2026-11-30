import { QUOTE_SHIPPING_LABELS } from "@/constants/labels-quote-shipping";
import { totalsText } from "@/features/quote/shipping-estimate-rules";

import { VehicleOptionsTable } from "./VehicleOptionsTable";

import type { VehicleOption } from "@/features/quote/shipping-estimate-schemas";

const V = QUOTE_SHIPPING_LABELS.vehicles;

/**
 * Vehicles for the whole quote and, when more than one batch is planned, for one batch with every line split evenly
 * (SE2 `perBatch`, each line `ceil(cartons / N)` on the BE) — labelled "ước lượng" (QUYET-DINH C4). Each table marks
 * its own cheapest option (QUYET-DINH B9): one batch's suggestion is worked out from that batch's options, as the BE
 * picks that batch's vehicle types from its own cartons.
 */
export function ShippingVehiclesResult({
  plannedDeliveryBatches,
  whole,
  perBatch,
  perBatchTotals,
}: {
  plannedDeliveryBatches: number;
  whole: readonly VehicleOption[];
  perBatch: readonly VehicleOption[] | null;
  perBatchTotals?: { cartons: number; volumeM3: number; weightKg: number } | null;
}) {
  return (
    <div className="space-y-3">
      <VehicleOptionsTable title={V.wholeTitle} options={whole} />
      {plannedDeliveryBatches > 1 && perBatch && (
        <section aria-label={V.perBatchTitle} className="space-y-1.5">
          <h4 className="text-ink-primary text-xs font-semibold">{V.perBatchTitle}</h4>
          {perBatchTotals && (
            <p className="text-ink-secondary text-xs tabular-nums">{totalsText(perBatchTotals)}</p>
          )}
          <VehicleOptionsTable title={V.perBatchTitle} options={perBatch} />
        </section>
      )}
    </div>
  );
}
