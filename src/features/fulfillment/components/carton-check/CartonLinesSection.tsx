"use client";

import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format/number";
import { lineCartonUnits } from "@/features/fulfillment/carton-check-selectors";
import { CELL } from "@/components/shared/column-helpers";

import { LINK, MONO, Section } from "../primitives";

import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const L = UI_LABELS.cartonCheck.lines;
const TH = "px-3 py-2 font-semibold";
const TD = "px-3 py-2 text-[0.8125rem]";
const NUM_TD = `${TD} text-right ${CELL.number}`;

/**
 * Dòng hàng của đơn và tiến độ của từng dòng (docs 08 §3, §4.4 bước 8.3): số cái cần của đợt giao của task, số thùng,
 * đã kiểm, đã loại, đã vào shipment, số cái trong thùng và còn thiếu bao nhiêu cái.
 */
export function CartonLinesSection({ session }: { session: CartonCheckSession }) {
  return (
    <Section bare title={L.title}>
      <div className="border-border-default bg-bg-surface overflow-x-auto rounded-[var(--r-sm)] border">
        <table className="w-full">
          <caption className="sr-only">{L.title}</caption>
          <thead className="text-ink-primary bg-bg-subtle border-border-default border-b text-left text-xs">
            <tr>
              <th scope="col" className={`${TH} text-left`}>
                {L.sku}
              </th>
              {[L.cartons, L.labeled, L.removed, L.shipped, L.cartonUnits, L.missing].map(
                (header) => (
                  <th key={header} scope="col" className={`${TH} text-right`}>
                    {header}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {session.lines.map((line) => {
              const units = lineCartonUnits(session, line.orderLineId);
              return (
                <tr
                  key={line.orderLineId}
                  className="border-border-default border-b last:border-b-0"
                >
                  <td className={`${TD} ${MONO}`}>
                    <Link href={ADMIN_ROUTES.inventoryItems.bySku(line.sku)} className={LINK}>
                      {line.sku}
                    </Link>
                  </td>
                  <td className={NUM_TD}>{formatNumber(line.cartons)}</td>
                  <td className={NUM_TD}>{formatNumber(line.labeledCartons)}</td>
                  <td className={NUM_TD}>{formatNumber(line.removedCartons)}</td>
                  <td className={NUM_TD}>{formatNumber(line.shippedCartons)}</td>
                  <td className={NUM_TD}>{formatNumber(units)}</td>
                  <td className={NUM_TD}>
                    {units >= line.wantedUnits ? (
                      <span className="text-positive-ink font-sans">{L.done}</span>
                    ) : (
                      <span className="text-warning-ink">
                        {formatNumber(line.wantedUnits - units)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
