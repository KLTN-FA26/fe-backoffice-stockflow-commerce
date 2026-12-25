"use client";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { NEXT_IN_QUEUE_LABELS } from "@/constants/labels-next-in-queue";
import { PRICING_REQUEST_LABELS } from "@/constants/labels-pricing-request";
import { useCan } from "@/lib/auth/components/Can";
import { NextInQueue } from "@/components/backoffice/NextInQueue";
import { NoticeStrip } from "@/components/shared/NoticeStrip";

import { useCostingQueueHead } from "../../queries";

import type { QueueItem } from "@/components/backoffice/NextInQueue";
import type { CostingFacts } from "../../types";

const DONE = COSTING_LABELS.entry.done;

/** The next request waiting for a cost: `undefined` while it is read or when it cannot be, `null` when none is left. */
function useNextToCost(pricingRequestId: string): QueueItem | null | undefined {
  const canRead = useCan(PRICING_REQUEST_PERMISSIONS.read);
  const { data } = useCostingQueueHead(canRead);
  if (!canRead || !data) return undefined;
  const [head] = data.items;
  if (!head) return null;
  // The answer read before this request left the queue, still being read again
  if (head.id === pricingRequestId) return undefined;
  return {
    code: PRICING_REQUEST_LABELS.revision(head.requestNumber, head.revisionNo),
    href: ADMIN_ROUTES.pricingRequests.costs(head.id),
    waiting: data.totalElements,
  };
}

/**
 * What became of the request the Accountant has just dealt with on this page, with the way on to the next one waiting for a
 * cost. A request that left the step some other way (Sales took it back) has its status in the header and no strip.
 */
export function CostingDoneStrip({ facts }: { facts: CostingFacts }) {
  const next = useNextToCost(facts.pricingRequestId);
  const text =
    facts.status === "COSTED" ? DONE.costed : facts.status === "RETURNED" ? DONE.returned : null;
  if (!text) return null;
  return (
    <NoticeStrip
      tone={facts.status === "COSTED" ? "positive" : "info"}
      action={<NextInQueue next={next} emptyLabel={NEXT_IN_QUEUE_LABELS.costingEmpty} />}
    >
      {text}
    </NoticeStrip>
  );
}
