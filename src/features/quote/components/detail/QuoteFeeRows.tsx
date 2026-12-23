"use client";

import { QUOTE_FEE_KIND_LABELS } from "@/constants/labels-quote-pricing";
import { formatMoney } from "@/lib/format/money";
import { plateCheckOf, plateChecksWithoutFee } from "@/features/quote/plate-work-selectors";
import { cartonSurchargeText } from "@/features/quote/pricing-selectors";
import { PlateWork } from "@/components/backoffice/PlateWork";

import { MONO } from "../copy";

import type { ReactNode } from "react";
import type { Quote } from "@/features/quote/types";

function Row({
  kind,
  sku,
  detail,
  amount,
  rate = "",
}: {
  kind: string;
  sku: string | null | undefined;
  detail?: ReactNode;
  amount: ReactNode;
  rate?: string;
}) {
  return (
    <tr className="align-top">
      <th scope="row" className="text-ink-secondary py-1.5 text-left font-normal">
        {kind}
        {sku && <span className={`ml-1 ${MONO}`}>{sku}</span>}
        {detail && <div className="text-xs">{detail}</div>}
      </th>
      <td className="py-1.5 text-right whitespace-nowrap">{amount}</td>
      <td className={`text-ink-tertiary py-1.5 pl-3 text-right whitespace-nowrap ${MONO}`}>
        {rate}
      </td>
    </tr>
  );
}

/**
 * The fee lines of a quote, each plate fee with its plate work (what is made, how many plates, the price of one), and a line
 * for a SKU whose plates are charged nothing: reused, or waiting for a price. A draft reads the live check, a sent quote the
 * one frozen at its send.
 */
export function QuoteFeeRows({ quote }: { quote: Quote }) {
  return (
    <table className="w-full text-[0.8125rem]">
      <caption className="sr-only">Các dòng phí</caption>
      <tbody className="divide-y divide-[var(--table-line)]">
        {quote.fees.map((fee) => {
          const surcharge = cartonSurchargeText(fee);
          const check = plateCheckOf(quote, fee);
          return (
            <Row
              key={fee.id}
              kind={QUOTE_FEE_KIND_LABELS[fee.kind]}
              sku={fee.sku}
              detail={
                check ? (
                  <PlateWork work={check} />
                ) : (
                  surcharge && <span className="text-ink-tertiary">{surcharge}</span>
                )
              }
              amount={
                fee.amount != null ? (
                  <span className={MONO}>{formatMoney(fee.amount, "VND")}</span>
                ) : (
                  <span className="text-warning-ink">Chưa nhập</span>
                )
              }
              rate={fee.taxRate != null ? `VAT ${fee.taxRate}%` : ""}
            />
          );
        })}
        {plateChecksWithoutFee(quote).map((check) => (
          <Row
            key={`plate-${check.sku}`}
            kind={QUOTE_FEE_KIND_LABELS.PLATE_FEE}
            sku={check.sku}
            detail={<PlateWork work={check} />}
            amount={
              <span className="text-ink-tertiary">
                {check.decision === "REFUSED" ? "Không thu" : "—"}
              </span>
            }
          />
        ))}
      </tbody>
    </table>
  );
}
