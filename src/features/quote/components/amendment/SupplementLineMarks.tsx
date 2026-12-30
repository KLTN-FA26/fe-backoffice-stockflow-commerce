import { DOCUMENT_LABELS } from "@/constants/labels-document";
import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { DOC_CELL } from "@/components/shared/DocumentTable";
import { StatusTag } from "@/components/shared/StatusTag";

import type { ComponentProps } from "react";
import type { SupplementRowRole } from "@/constants/quote-amendments";

const TONE: Record<SupplementRowRole, ComponentProps<typeof StatusTag>["tone"]> = {
  KEEP: "neutral",
  CHANGE: "warning",
  ADD: "positive",
  REMOVE: "danger",
};

/** What a supplementary quote does with a line of the order, beside the product's name. */
export function SupplementRoleTag({ role }: { role: SupplementRowRole }) {
  return (
    <StatusTag tone={TONE[role]} className="shrink-0">
      {L.roles[role]}
    </StatusTag>
  );
}

/**
 * Under the product of a changed line: how the order has it now. What it becomes stands in the columns, so the two are
 * never mixed in one cell.
 */
export function SupplementBefore({
  role,
  cartons,
  unitPrice,
}: {
  role: SupplementRowRole;
  cartons?: number | null;
  unitPrice?: number | null;
}) {
  const facts = [
    cartons != null && DOCUMENT_LABELS.cartons(formatNumber(cartons)),
    unitPrice != null && DOCUMENT_LABELS.perUnit(formatMoney(unitPrice, "VND")),
  ].filter((fact): fact is string => !!fact);
  if (role !== "CHANGE" || facts.length === 0) return null;
  return <span className={DOC_CELL.sub}>{L.onOrder(facts.join(" · "))}</span>;
}
