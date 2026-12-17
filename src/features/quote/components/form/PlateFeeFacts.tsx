"use client";

import { QUOTE_FEE_LABELS } from "@/constants";
import {
  PLATE_FEE_DECISION_LABELS,
  PLATE_FEE_REASON_LABELS,
  PLATE_SET_STATUS_LABELS,
  PRICE_CHECK_VERDICT_LABELS,
} from "@/constants/labels-quote-costing";
import { QUOTE_FORM_PRICING_LABELS as PL } from "@/constants/labels-quote-form-pricing";
import { PLATE_SET_STATUS_TONES, PRICE_CHECK_VERDICT_TONES } from "@/constants/quote-costing";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { StatusTag } from "@/components/shared/StatusTag";

import { FEE_BOX, FEE_TD } from "./fee-cell-classes";

import type { PlateFeeCheck } from "@/features/quote/types";

const DECISION_TONE = { REQUIRED: "neutral", REFUSED: "neutral", NOT_READY: "warning" } as const;

/**
 * What the BE says of a SKU's plate fee (BE `QuoteResponse.PlateFeeCheck`, the quote's live check on a draft): the
 * decision, why, the plate floor (labelled "Sàn", never cost - Sales never read a cost, BR-Q10), the fee's verdict once
 * one is entered, and the plate set's status and keep-until day. Short tags, no sentences.
 */
export function PlateFeeFacts({ check }: { check: PlateFeeCheck }) {
  const verdict = check.verdict && check.verdict !== "UNKNOWN" ? check.verdict : null;
  return (
    <div className="flex flex-wrap items-center gap-1 py-1.5 text-xs">
      {check.decision !== "UNKNOWN" && (
        <StatusTag tone={DECISION_TONE[check.decision]}>
          {PLATE_FEE_DECISION_LABELS[check.decision]}
        </StatusTag>
      )}
      {check.reason && check.reason !== "UNKNOWN" && (
        <StatusTag>{PLATE_FEE_REASON_LABELS[check.reason]}</StatusTag>
      )}
      {check.decision === "REQUIRED" && check.floorAmount != null && (
        <span className="text-ink-secondary tabular-nums">
          {PL.plate.floor(formatMoney(check.floorAmount, "VND"))}
        </span>
      )}
      {verdict && (
        <StatusTag tone={PRICE_CHECK_VERDICT_TONES[verdict]}>
          {PRICE_CHECK_VERDICT_LABELS[verdict]}
        </StatusTag>
      )}
      {check.plateStatus && check.plateStatus !== "UNKNOWN" && (
        <StatusTag tone={PLATE_SET_STATUS_TONES[check.plateStatus]}>
          {PLATE_SET_STATUS_LABELS[check.plateStatus]}
        </StatusTag>
      )}
      {check.keepUntil && (
        <span className="text-ink-secondary">
          {PL.plate.keepUntil(formatDate(check.keepUntil))}
        </span>
      )}
    </div>
  );
}

/**
 * A SKU the BE takes no plate fee for on this save - REFUSED (it must not carry one) or NOT_READY with nothing typed
 * (no cost or no plate set yet; the send answers 409 QUOTE_PRICING_NOT_READY): a read-only row, no amount box, since the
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
