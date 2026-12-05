"use client";

import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { lineCartonUnits } from "@/features/fulfillment/carton-check-selectors";

import { LINK, MONO, Section } from "../primitives";

import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const L = UI_LABELS.cartonCheck.lines;
const TH = "text-ink-secondary px-3 py-2 text-xs font-medium";
const TD = "px-3 py-2 text-[0.8125rem]";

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
          <thead className="bg-bg-subtle border-border-default border-b">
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
                  <td className={`${TD} text-right ${MONO}`}>{line.cartons}</td>
                  <td className={`${TD} text-right ${MONO}`}>{line.labeledCartons}</td>
                  <td className={`${TD} text-right ${MONO}`}>{line.removedCartons}</td>
                  <td className={`${TD} text-right ${MONO}`}>{line.shippedCartons}</td>
                  <td className={`${TD} text-right ${MONO}`}>{units}</td>
                  <td className={`${TD} text-right ${MONO}`}>
                    {units >= line.wantedUnits ? (
                      <span className="text-positive">{L.done}</span>
                    ) : (
                      <span className="text-warning">{line.wantedUnits - units}</span>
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
