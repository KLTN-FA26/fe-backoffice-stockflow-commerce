"use client";

import {
  ADMIN_ROUTES,
  COST_SHEET_PERMISSIONS,
  MARGIN_POLICY_PERMISSIONS,
  QUOTE_PRICE_REVIEW_LABELS,
} from "@/constants";
import { BAND_LAYER_LABELS } from "@/constants/labels-quote-costing";
import { formatDecimal } from "@/lib/format/number";
import { cn } from "@/lib/utils";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL } from "@/components/shared/column-helpers";

import { MarginCell, SubmittedMoney, SubmittedZone, ZoneTag, money } from "./margin-cells";

import type { PriceReviewMarginLine } from "@/features/quote/types";

const S = QUOTE_PRICE_REVIEW_LABELS.section;
const M = QUOTE_PRICE_REVIEW_LABELS.margins;
const TH = "px-3 py-2 font-semibold";
const TD = "px-3 py-1.5 align-top";
const NUM = `${TD} text-right ${CELL.number}`;
export const MARGIN_TABLE_FRAME =
  "border-border-default bg-bg-surface focus-visible:ring-brand overflow-x-auto rounded-(--section-radius) border focus-visible:ring-2 focus-visible:outline-none";
const LINK = "text-accent-text hover:underline";

/** The cost, opening the SKU's cost sheets: why it is what it is. */
function CostCell({ line }: { line: PriceReviewMarginLine }) {
  if (line.unitCost == null) return <>{money(null)}</>;
  return (
    <PermittedLink
      permission={COST_SHEET_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.costSheets.ofSku(line.sku)}
      className={LINK}
    >
      <span className="sr-only">{M.openCost(line.sku)} </span>
      {money(line.unitCost)}
    </PermittedLink>
  );
}

/** Which policy layer the band came from, and its markup pair (`+min% / +target%` over cost); it opens the policy. */
function LayerCell({ line }: { line: PriceReviewMarginLine }) {
  const layer = line.layer && line.layer !== "UNKNOWN" ? BAND_LAYER_LABELS[line.layer] : null;
  return (
    <>
      <span className={`${CELL.text} block`}>
        {layer ? (
          <PermittedLink
            permission={MARGIN_POLICY_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.marginPolicy}
            className={LINK}
          >
            {layer}
          </PermittedLink>
        ) : (
          "—"
        )}
      </span>
      {line.minMarkupPercent != null && line.targetMarkupPercent != null && (
        <span className={`${CELL.sub} block tabular-nums`}>
          {M.markup(
            formatDecimal(line.minMarkupPercent, 2),
            formatDecimal(line.targetMarkupPercent, 2),
          )}
        </span>
      )}
    </>
  );
}

/**
 * The Sales Manager's table (BE `QuotePriceReviewMarginsResponse.lines`): each break with its price, cost, floor,
 * suggested price, margin, zone and band layer, per unit, in the figures of `figuresAt`; the submitted cost, floor and
 * zone beneath when they changed since. Breaks below cost are tinted. Read only — the FE works nothing out.
 */
export function MarginTable({ lines }: { lines: readonly PriceReviewMarginLine[] }) {
  const sorted = [...lines].sort((a, b) => a.lineNo - b.lineNo || a.minCartons - b.minCartons);
  return (
    <div role="region" aria-label={M.caption} tabIndex={0} className={MARGIN_TABLE_FRAME}>
      <table className="w-full min-w-[880px] text-[0.8125rem]">
        <caption className="sr-only">{M.caption}</caption>
        <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-left text-xs">
          <tr>
            <th scope="col" className={TH}>
              {S.lineHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {S.tierHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {S.priceHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {M.unitCost}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {S.floorHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {S.suggestedHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {M.margin}
            </th>
            <th scope="col" className={TH}>
              {M.zone}
            </th>
            <th scope="col" className={TH}>
              {M.layer}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--table-line)]">
          {sorted.map((line, index) => (
            <tr
              key={`${line.lineNo}-${line.minCartons}`}
              className={cn(line.zone === "BELOW_COST" && "bg-danger/5")}
            >
              <td className={TD}>
                {sorted[index - 1]?.lineNo !== line.lineNo && (
                  <span className={`block ${CELL.sku}`}>
                    {line.lineNo}. {line.sku}
                  </span>
                )}
              </td>
              <td className={NUM}>≥ {line.minCartons}</td>
              <td className={NUM}>{money(line.price)}</td>
              <td className={NUM}>
                <CostCell line={line} />
                <SubmittedMoney now={line.unitCost} submitted={line.submittedUnitCost} />
              </td>
              <td className={NUM}>
                {money(line.floorPrice)}
                <SubmittedMoney now={line.floorPrice} submitted={line.submittedFloorPrice} />
              </td>
              <td className={NUM}>{money(line.suggestedPrice)}</td>
              <td className={NUM}>
                <MarginCell amount={line.marginAmount} percent={line.marginOnPrice} />
              </td>
              <td className={TD}>
                <ZoneTag zone={line.zone} />
                <SubmittedZone now={line.zone} submitted={line.submittedZone} />
              </td>
              <td className={TD}>
                <LayerCell line={line} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
