"use client";

import { QUOTE_PRICE_REVIEW_LABELS } from "@/constants";
import { PlateWork } from "@/components/backoffice/PlateWork";
import { CELL } from "@/components/shared/column-helpers";
import { StatusTag } from "@/components/shared/StatusTag";

import { marginPlateWork } from "../../plate-work-selectors";
import { MARGIN_TABLE_FRAME } from "./MarginTable";
import { SubmittedMoney, SubmittedZone, ZoneTag, money } from "./margin-cells";

import type { PriceReviewMarginPlateFee } from "@/features/quote/types";

const S = QUOTE_PRICE_REVIEW_LABELS.section;
const M = QUOTE_PRICE_REVIEW_LABELS.margins;
const TH = "px-3 py-2 font-semibold";
const TD = "px-3 py-1.5 align-top";
const NUM = `${TD} text-right ${CELL.number}`;

/** The makings the fee charges (BE `Making`: cause, plates, price of one, cost), one per line. */
function Makings({ fee }: { fee: PriceReviewMarginPlateFee }) {
  if (fee.makings.length === 0) return <span className="text-ink-tertiary">{M.noMakings}</span>;
  return <PlateWork work={marginPlateWork(fee)} />;
}

/**
 * Each plate fee against what its plates cost (BE `QuotePriceReviewMarginsResponse.plateFees`, KE-HOACH 3.11.5): the fee,
 * the plate cost (its floor), the zone, the makings charged — of now while the review waits, flagged "Đã đổi từ lúc gửi"
 * when they changed since the submission (`makingsChanged`).
 */
export function PlateFeeMarginTable({ fees }: { fees: readonly PriceReviewMarginPlateFee[] }) {
  if (fees.length === 0) return null;
  return (
    <div role="region" aria-label={M.plateCaption} tabIndex={0} className={MARGIN_TABLE_FRAME}>
      <table className="w-full min-w-[720px] text-[0.8125rem]">
        <caption className="sr-only">{M.plateCaption}</caption>
        <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-left text-xs">
          <tr>
            <th scope="col" className={TH}>
              {S.lineHeader}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {M.plateFee}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {M.plateCost}
            </th>
            <th scope="col" className={TH}>
              {M.zone}
            </th>
            <th scope="col" className={TH}>
              {M.makings}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--table-line)]">
          {fees.map((fee) => (
            <tr key={`${fee.lineNo}-${fee.sku}`}>
              <td className={`${TD} ${CELL.sku}`}>
                {fee.lineNo}. {fee.sku}
              </td>
              <td className={NUM}>{money(fee.price)}</td>
              <td className={NUM}>
                {money(fee.plateCost)}
                <SubmittedMoney now={fee.plateCost} submitted={fee.submittedPlateCost} />
              </td>
              <td className={TD}>
                <ZoneTag zone={fee.zone} />
                <SubmittedZone now={fee.zone} submitted={fee.submittedZone} />
              </td>
              <td className={TD}>
                <Makings fee={fee} />
                {fee.makingsChanged === true && (
                  <StatusTag tone="warning" className="mt-1">
                    {M.makingsChanged}
                  </StatusTag>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
