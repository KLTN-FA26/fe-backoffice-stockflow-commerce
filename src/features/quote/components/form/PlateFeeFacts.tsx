"use client";

import { QUOTE_FEE_LABELS } from "@/constants";
import { PRICE_CHECK_VERDICT_LABELS } from "@/constants/labels-quote-costing";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import { PRICE_CHECK_VERDICT_TONES } from "@/constants/quote-costing";
import { formatMoney } from "@/lib/format/money";
import { PlateWork } from "@/components/backoffice/PlateWork";
import { StatusTag } from "@/components/shared/StatusTag";

import { FEE_BOX, FEE_TD } from "./fee-cell-classes";

import type { PlateFeeCheck } from "@/features/quote/types";

/**
 * What the BE says of a SKU's plate fee (BE `QuoteResponse.PlateFeeCheck`, the quote's live check on a draft): the plates to
 * make and their price (`PlateWork`), the fee's floor (labelled "Sàn", never cost - Sales never read a cost, BR-Q10) and its
 * verdict once one is entered. The decision and the plate set's status are not repeated: the work says both.
 */
export function PlateFeeFacts({ check }: { check: PlateFeeCheck }) {
  const verdict = check.verdict && check.verdict !== "UNKNOWN" ? check.verdict : null;
  const floor = check.decision === "REQUIRED" ? check.floorAmount : null;
  return (
    <div className="space-y-1 py-1.5 text-xs">
      <PlateWork work={check} />
      {(floor !== null || verdict) && (
        <div className="flex flex-wrap items-center gap-1">
          {floor !== null && (
            <span className="text-ink-secondary tabular-nums">
              {PL.plate.floor(formatMoney(floor, "VND"))}
            </span>
          )}
          {verdict && (
            <StatusTag tone={PRICE_CHECK_VERDICT_TONES[verdict]}>
              {PRICE_CHECK_VERDICT_LABELS[verdict]}
            </StatusTag>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A SKU the BE takes no plate fee for on this save - REFUSED (it must not carry one) or NOT_READY with nothing typed
 * (no price, no remake decided or no plate set yet; the send answers 409 QUOTE_PRICING_NOT_READY): a read-only row, no amount box, since the
 * BE refuses or drops what would be typed (`QuoteService.fees`).
 */
export function PlateCheckRow({ check }: { check: PlateFeeCheck }) {
  return (
    <tr>
      <th scope="row" className={`${FEE_TD} text-ink-primary text-left font-normal`}>
        <span className={FEE_BOX}>{QUOTE_FEE_LABELS.PLATE_FEE}</span>
      </th>
      <td className={`${FEE_TD} text-ink-tertiary text-right`}>
        <span className={`${FEE_BOX} justify-end`}>
          {check.decision === "REFUSED" ? PL.plate.notCharged : "—"}
        </span>
      </td>
      <td className={`${FEE_TD} text-ink-tertiary text-right`}>
        <span className={`${FEE_BOX} justify-end`}>—</span>
      </td>
      <td className={`${FEE_TD} text-ink-tertiary text-right`}>
        <span className={`${FEE_BOX} justify-end`}>—</span>
      </td>
      <td className={FEE_TD}>
        <PlateFeeFacts check={check} />
      </td>
      <td className={`${FEE_TD} text-ink-tertiary text-right`}>
        <span className={`${FEE_BOX} justify-end`}>—</span>
      </td>
    </tr>
  );
}
