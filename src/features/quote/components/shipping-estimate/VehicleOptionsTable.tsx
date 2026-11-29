import { QUOTE_SHIPPING_LABELS } from "@/constants/labels-quote-shipping";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type { VehicleOption } from "@/features/quote/shipping-estimate-schemas";

const C = QUOTE_SHIPPING_LABELS.vehicles.columns;
const V = QUOTE_SHIPPING_LABELS.vehicles;
const TH = "px-2.5 py-1.5 font-medium";
const TD = "px-2.5 py-1.5 align-top";
const NUM = `${TD} text-right tabular-nums`;

/**
 * Vehicles per vehicle type (SE2 / SE3 `VehicleOption`): type, vehicles, how full the last one is, reference rental
 * price. A run cut short by its time budget or leaving cartons unplaced says so under the type — an estimate, never a
 * load plan.
 */
export function VehicleOptionsTable({
  title,
  options,
}: {
  title: string;
  options: readonly VehicleOption[];
}) {
  if (options.length === 0) return <p className="text-ink-tertiary text-xs">{V.empty}</p>;
  return (
    <div className="border-border-default overflow-x-auto rounded-[var(--r-sm)] border">
      <table className="w-full min-w-[26rem] text-[0.8125rem]">
        <caption className="text-ink-secondary px-2.5 py-1.5 text-left text-xs font-medium">
          {title}
        </caption>
        <thead className="bg-bg-subtle text-ink-secondary border-y border-(--table-line) text-left">
          <tr>
            <th scope="col" className={TH}>
              {C.type}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {C.vehicles}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {C.lastFill}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {C.price}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--table-line)]">
          {options.map((option) => (
            <tr key={option.vehicleTypeId}>
              <td className={TD}>
                <span className="text-ink-primary block">{option.name}</span>
                {option.unplacedCartons > 0 && (
                  <span className="text-warning-ink block text-xs">
                    {V.unplaced(formatNumber(option.unplacedCartons))}
                  </span>
                )}
                {option.budgetExhausted && (
                  <span className="text-ink-tertiary block text-xs">{V.budgetExhausted}</span>
                )}
              </td>
              <td className={NUM}>{formatNumber(option.vehicles)}</td>
              <td className={NUM}>{`${option.lastVehicleFillPercent}%`}</td>
              <td className={NUM}>
                {option.rentalPrice != null
                  ? formatMoney(option.rentalPrice, option.currency ?? "VND")
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
