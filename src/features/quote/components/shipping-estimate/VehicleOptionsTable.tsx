import { BadgeCheck } from "lucide-react";

import { QUOTE_SHIPPING_LABELS } from "@/constants/labels-quote-shipping";
import {
  suggestedVehicleOption,
  vehicleOptionTotal,
} from "@/features/quote/shipping-estimate-rules";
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
 * price and what the vehicles would cost in all (vehicles × price). A run cut short by its time budget or leaving cartons
 * unplaced says so under the type — an estimate, never a load plan. A type not planned in time (`timedOut`) has no
 * figure: its row reads "Hết thời gian tính, thử lại" instead of numbers. The cheapest complete, priced option planned in
 * time is marked "Đề xuất - chi phí thấp nhất" (QUYET-DINH B9): the business hires its own vehicles, so it should see
 * what costs it least; an option with no price, incomplete or timed out is never the suggestion.
 */
export function VehicleOptionsTable({
  title,
  options,
}: {
  title: string;
  options: readonly VehicleOption[];
}) {
  if (options.length === 0) return <p className="text-ink-tertiary text-xs">{V.empty}</p>;
  const suggested = suggestedVehicleOption(options);
  return (
    <div className="border-border-default overflow-x-auto rounded-[var(--r-sm)] border">
      <table className="w-full min-w-[32rem] text-[0.8125rem]">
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
            <th scope="col" className={`${TH} text-right`}>
              {C.total}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--table-line)]">
          {options.map((option) => {
            if (option.timedOut) return <TimedOutRow key={option.vehicleTypeId} option={option} />;
            const total = vehicleOptionTotal(option);
            const currency = option.currency ?? "VND";
            return (
              <tr key={option.vehicleTypeId}>
                <td className={TD}>
                  <span className="text-ink-primary block">{option.name}</span>
                  {option === suggested && (
                    <span className="text-accent-text inline-flex items-center gap-1 text-xs font-medium">
                      <BadgeCheck className="text-accent size-3.5" aria-hidden="true" />
                      {V.suggested}
                    </span>
                  )}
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
                  {option.rentalPrice != null ? formatMoney(option.rentalPrice, currency) : "—"}
                </td>
                <td className={NUM}>{total != null ? formatMoney(total, currency) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** A type not planned in time: nothing placed, so no vehicles, fill nor cost — only that it may be asked again. */
function TimedOutRow({ option }: { option: VehicleOption }) {
  return (
    <tr>
      <td className={TD}>
        <span className="text-ink-primary block">{option.name}</span>
      </td>
      <td colSpan={4} className={`${TD} text-warning-ink text-right text-xs`}>
        {V.timedOut}
      </td>
    </tr>
  );
}
