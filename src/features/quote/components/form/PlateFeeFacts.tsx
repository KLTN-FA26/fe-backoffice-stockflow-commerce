"use client";

import { QUOTE_FEE_LABELS } from "@/constants";
import { QUOTE_DOCUMENT_LABELS as D } from "@/constants/labels-quote-document";

import { formatMoney } from "@/lib/format/money";

import { PlateWork } from "@/components/backoffice/PlateWork";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";

import { LINE_BOX, LINE_CELL, LINE_FIGURE, LINE_SUB_TEXT } from "./line-cell-classes";
import { VerdictText } from "./LineVerdictText";

import type { PlateFeeCheck } from "@/features/quote/types";

/**
 * First cells of a plate fee's row: what is charged, and the plates to make with their price (`PlateWork`; it says the
 * decision and the plate set's status, so they are not repeated).
 */
export function PlateFeeName({ check, sku }: { check?: PlateFeeCheck; sku?: string }) {
  return (
    <>
      <td className={LINE_CELL} />
      <th scope="row" className={`${LINE_CELL} text-ink-primary text-left font-normal`}>
        <span className={LINE_BOX}>{QUOTE_FEE_LABELS.PLATE_FEE}</span>
        {sku && <span className={`${LINE_SUB_TEXT} ${FACT_CODE_CLASS}`}>{sku}</span>}
        {check && (
          <div className="text-xs leading-4">
            <PlateWork work={check} quiet />
          </div>
        )}
      </th>
    </>
  );
}

/**
 * The fee against its floor, in the goods' own columns: the floor (never cost - Sales never read a cost, BR-Q10) and,
 * where the goods have a suggested price, the BE's verdict once an amount is saved.
 */
export function PlateFeeBand({ check }: { check?: PlateFeeCheck }) {
  const verdict = check?.verdict && check.verdict !== "UNKNOWN" ? check.verdict : null;
  const floor = check?.decision === "REQUIRED" ? check.floorAmount : null;
  return (
    <>
      <td className={LINE_CELL}>
        {floor != null && (
          <span className={`${LINE_FIGURE} text-ink-secondary`}>{formatMoney(floor, "VND")}</span>
        )}
      </td>
      <td className={LINE_CELL}>
        {verdict && (
          <span className={LINE_FIGURE}>
            <VerdictText verdict={verdict} />
          </span>
        )}
      </td>
    </>
  );
}

/**
 * A SKU the BE takes no plate fee for on this save - REFUSED (it must not carry one) or NOT_READY with nothing typed
 * (no price, no remake decided or no plate set yet; the send answers 409 QUOTE_PRICING_NOT_READY): a read-only row, no
 * amount box, since the BE refuses or drops what would be typed (`QuoteService.fees`).
 */
export function PlateCheckRow({ check }: { check: PlateFeeCheck }) {
  return (
    <tr>
      <PlateFeeName check={check} />
      <td className={LINE_CELL} colSpan={5} />
      <td className={LINE_CELL}>
        <span className={`${LINE_FIGURE} text-ink-secondary`}>
          {check.decision === "REFUSED" ? D.notCharged : "—"}
        </span>
      </td>
    </tr>
  );
}
