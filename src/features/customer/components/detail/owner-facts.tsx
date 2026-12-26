import { CUSTOMER_DETAIL_LABELS } from "@/constants/labels-customer-detail";
import { SALES_OWNER_LABELS } from "@/constants/labels-sales-owner";
import { formatDate } from "@/lib/format/date";
import { SalesOwnerStateBadge } from "@/components/backoffice/SalesOwnerBadge";
import { Button } from "@/components/ui/button";

import { FactFailed, FactLoading } from "./FactState";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { SalesOwnerDetail } from "@/lib/references/sales-owner";

const L = CUSTOMER_DETAIL_LABELS.summary;
const O = SALES_OWNER_LABELS.card;
const QUIET = "text-ink-tertiary font-normal";

/** "Đổi" / "Giao" beside the name it changes; a screen reader hears whose name that is. */
function ChangeButton({ assign, onClick }: { assign: boolean; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="xs"
      aria-label={assign ? O.assign : O.change}
      onClick={onClick}
    >
      {assign ? L.assign : L.change}
    </Button>
  );
}

/**
 * "Sale phụ trách": the name, since when, and the way to change it for whoever may (BR-S01). A customer nobody looks after
 * says so, and still names the one who did (BR-S08). Nothing when the BE has no record (`null`).
 */
export function ownerFacts(
  query: UseQueryResult<SalesOwnerDetail | null, unknown>,
  onChange: (() => void) | undefined,
): [string, ReactNode][] {
  if (query.isError)
    return [
      [O.title, <FactFailed key="owner" text={O.loadError} onRetry={() => void query.refetch()} />],
    ];
  if (query.isPending) return [[O.title, <FactLoading key="owner" label={O.title} />]];
  const owner = query.data;
  if (!owner) return [];
  const assigned = owner.state === "ASSIGNED";
  const since = owner.since && <span className={QUIET}>{L.since(formatDate(owner.since))}</span>;
  const facts: [string, ReactNode][] = [
    [
      O.title,
      <span key="owner" className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {assigned ? (
          <span>
            {owner.salesOwnerName ?? O.none}
            {owner.active === false && <span className={QUIET}> {O.left}</span>}
          </span>
        ) : (
          <SalesOwnerStateBadge state={owner.state ?? "UNASSIGNED"} />
        )}
        {since}
        {onChange && <ChangeButton assign={!assigned} onClick={onChange} />}
      </span>,
    ],
  ];
  if (!assigned && owner.salesOwnerName)
    facts.push([
      O.formerOwner,
      <span key="former">
        {owner.salesOwnerName} <span className={QUIET}>{O.left}</span>
      </span>,
    ]);
  return facts;
}
