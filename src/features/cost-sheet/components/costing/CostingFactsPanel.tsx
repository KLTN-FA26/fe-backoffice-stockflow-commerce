"use client";

import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { formatPhone } from "@/lib/format/phone";
import { ProfileFact, ProfileFrame, fillRowSpan } from "@/components/shared/ObjectPage";

import { volumeText, weightText } from "./facts-format";

import type { ReactNode } from "react";
import type { CostingFacts } from "../../types";

const F = COSTING_LABELS.facts;
const SUB = "text-ink-tertiary block text-xs font-normal";

/**
 * The frame's short facts: what is shipped in all, and when if it goes at once (several batches have a table with their
 * dates). The customer is in the page header.
 */
function factsOf(facts: CostingFacts): [string, ReactNode][] {
  const { totals, batches, deliveryDates } = facts;
  const list: [string, ReactNode][] = [
    [
      F.totals,
      <>
        {F.totalCartons(formatNumber(totals.cartons))}
        <span className={SUB}>
          {F.totalUnits(formatNumber(totals.units))} · {volumeText(totals.volumeM3)} ·{" "}
          {weightText(totals.weightKg)}
        </span>
      </>,
    ],
  ];
  const date = facts.requestedDeliveryDate ?? deliveryDates[0];
  if (date && (batches.length <= 1 || deliveryDates.length === 0))
    list.push([F.dates, formatDate(date)]);
  return list;
}

/**
 * "Thông số tính giá" (HOP-DONG-API §4.1), read only: totals, where the goods go, the coordinator's and Sales' notes below.
 * Everything else the Accountant prices from is in `CostingFactsDetail` and in the text the header's "Sao chép thông số"
 * copies.
 */
export function CostingFactsPanel({ facts }: { facts: CostingFacts }) {
  const list = factsOf(facts);
  const notes = [
    facts.feasibilityNote ? `${F.feasibilityNote}: ${facts.feasibilityNote}` : null,
    facts.belowMoqNote ? `${F.belowMoqNote}: ${facts.belowMoqNote}` : null,
  ].filter((line): line is string => line !== null);
  const address = facts.deliveryAddress;
  return (
    <ProfileFrame
      label={F.title}
      footer={
        notes.length > 0 ? (
          <ul className="text-ink-secondary space-y-1 text-sm whitespace-pre-line">
            {notes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : undefined
      }
    >
      {list.map(([label, value]) => (
        <ProfileFact key={label} label={label}>
          {value}
        </ProfileFact>
      ))}
      <ProfileFact label={F.delivery} span={fillRowSpan(list.length)}>
        {address.label}
        <span className={SUB}>
          {address.recipientName} · {formatPhone(address.phone)}
        </span>
      </ProfileFact>
    </ProfileFrame>
  );
}
