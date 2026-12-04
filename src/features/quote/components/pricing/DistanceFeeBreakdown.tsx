import { DISTANCE_FEE_LABELS as D } from "@/constants/labels-quote-pricing";
import { DISTANCE_FEE_STATUS } from "@/constants/statuses";
import { formatMoney } from "@/lib/format/money";
import { formatFixed } from "@/lib/format/number";
import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";

import { MONO } from "../copy";

import { UnmeasuredSkusNotice } from "./UnmeasuredSkusNotice";

import type { DistanceFeeBatch, DistanceShippingFee } from "@/features/quote/types";

const C = D.columns;
const TH = "px-2 py-1.5 font-medium";
const NUM = `px-2 py-1.5 text-right ${MONO}`;
const money = (value: number | null) => (value === null ? "—" : formatMoney(value, "VND"));

type Breakdown = Pick<
  DistanceShippingFee,
  "status" | "km" | "bandCode" | "bandChosenByHand" | "policyVersionNo" | "unmeasuredSkus"
> & {
  /** `chargedFee` (quote detail only): what the offer charges for the trip — shown beside the fee computed. */
  batches: readonly (DistanceFeeBatch & { chargedFee?: number | null })[];
  total: number | null;
};

/**
 * The shipping fee by distance band × m³ (pricing plan 2026-12-03 §2): the road km or the band chosen by hand, why it was
 * not priced (in Vietnamese), each batch's m³ and parts (drop fee, volume fee, extra-km fee), whether the minimum applied,
 * the batch fee and the total — and, on the quote detail, what each trip charges (pricing round 2 item 11); the SKUs
 * that have no carton measures, who adds them and where. Shared by the quote form and detail.
 */
export function DistanceFeeBreakdown({
  fee,
  onReselectAddress,
}: {
  fee: Breakdown;
  /** Form báo giá: "Địa chỉ chưa ghim" kèm nút đưa con trỏ về ô địa chỉ giao. */
  onReselectAddress?: () => void;
}) {
  const priced = fee.total !== null;
  const charged = fee.batches.some((batch) => batch.chargedFee != null);
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[0.8125rem]">
        <div>
          <dt className="text-ink-tertiary text-xs">{D.km}</dt>
          <dd className={`text-ink-primary ${MONO}`}>
            {fee.km != null ? D.kmValue(formatFixed(fee.km, 1)) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-ink-tertiary text-xs">{D.band}</dt>
          <dd className="text-ink-primary">
            {fee.bandCode ?? "—"}
            {fee.bandChosenByHand && (
              <span className="text-ink-tertiary text-xs"> ({D.bandByHand})</span>
            )}
          </dd>
        </div>
      </dl>
      {/* BAND_BY_HAND: ô "Mốc" đã ghi "(chọn bằng tay)", không lặp lại bằng một nhãn. */}
      {fee.status !== DISTANCE_FEE_STATUS.ROAD &&
        !(fee.status === DISTANCE_FEE_STATUS.BAND_BY_HAND && fee.bandChosenByHand) && (
          <p className="flex flex-wrap items-center gap-2">
            <StatusTag tone="warning">{D.statuses[fee.status]}</StatusTag>
            {fee.status === DISTANCE_FEE_STATUS.NO_DESTINATION && onReselectAddress && (
              <Button type="button" variant="outline" size="sm" onClick={onReselectAddress}>
                {D.reselectAddress}
              </Button>
            )}
          </p>
        )}
      <UnmeasuredSkusNotice skus={fee.unmeasuredSkus} />
      {priced && fee.batches.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-[0.8125rem]">
            <caption className="sr-only">{D.title}</caption>
            <thead className="bg-bg-subtle text-ink-secondary border-y border-(--table-line) text-left">
              <tr>
                <th scope="col" className={TH}>
                  {C.batch}
                </th>
                {[C.volume, C.drop, C.volumeFee, C.extraKm, C.fee].map((label) => (
                  <th key={label} scope="col" className={`${TH} text-right`}>
                    {label}
                  </th>
                ))}
                {charged && (
                  <th scope="col" className={`${TH} text-right`}>
                    {C.charged}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-(--table-line)">
              {fee.batches.map((batch) => (
                <tr key={batch.batchNo}>
                  <th scope="row" className="text-ink-primary px-2 py-1.5 text-left font-normal">
                    {D.batch(batch.batchNo)}
                  </th>
                  <td className={NUM}>{formatFixed(batch.volumeM3, 3)}</td>
                  <td className={NUM}>{money(batch.dropFee)}</td>
                  <td className={NUM}>{money(batch.volumeFee)}</td>
                  <td className={NUM}>{money(batch.extraKmFee)}</td>
                  <td className={NUM}>
                    {money(batch.fee)}
                    {batch.minimumApplied && (
                      <span className="text-ink-tertiary block font-sans text-xs">
                        {D.minimumApplied}
                      </span>
                    )}
                  </td>
                  {charged && <td className={NUM}>{money(batch.chargedFee ?? null)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {priced && (
        <p className="text-ink-primary flex justify-between gap-4 border-t border-(--table-line) pt-2 text-[0.8125rem] font-semibold">
          <span>{D.total}</span>
          <span className={MONO}>{money(fee.total)}</span>
        </p>
      )}
    </div>
  );
}
