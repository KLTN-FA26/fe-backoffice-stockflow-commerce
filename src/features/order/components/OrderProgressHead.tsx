import { ORDER_DELIVERY_FAILURE_LABELS } from "@/constants";
import { ORDER_DOCUMENT_LABELS } from "@/constants/labels-order-document";

import { formatDateTime } from "@/lib/format";

import { FACT_LABEL_CLASS } from "@/components/shared/fact-classes";
import { LifecycleSteps } from "@/components/shared/ObjectPage";

import { useOrderLifecycle } from "./useOrderLifecycle";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth";
import type { Order } from "../types";

const M = ORDER_DOCUMENT_LABELS.milestones;

/** Lifecycle moments the BE dates (PR #133): only those that have happened are shown. */
const MILESTONES = [
  ["releasedAt", M.released],
  ["packedAt", M.checked],
  ["shippedAt", M.handedOver],
  ["deliveredAt", M.delivered],
  ["completedAt", M.completed],
  ["closedAt", M.closed],
] as const satisfies readonly (readonly [keyof Order, string])[];

function Milestone({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd className="text-ink-primary text-[0.8125rem] tabular-nums">{children}</dd>
    </div>
  );
}

function Milestones({ order }: { order: Order }) {
  const failure = order.deliveryFailureReason;
  const reached = MILESTONES.flatMap(([key, label]) => {
    const at = order[key];
    return at ? [{ key, label, at }] : [];
  });
  if (reached.length === 0 && !failure) return null;
  return (
    <dl aria-label={M.title} className="flex flex-wrap gap-x-6 gap-y-1">
      {reached.map(({ key, label, at }) => (
        <Milestone key={key} label={label}>
          {formatDateTime(at)}
        </Milestone>
      ))}
      {failure && (
        <Milestone label={M.deliveryFailed}>
          {failure === "UNKNOWN" ? M.unknownReason : ORDER_DELIVERY_FAILURE_LABELS[failure]}
        </Milestone>
      )}
    </dl>
  );
}

/**
 * How far the order has come, right under its header and outside any frame (backoffice-erp-ui B11c): the lifecycle, then
 * the moments it has passed on one quiet line.
 */
export function OrderProgressHead({
  order,
  can,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
}) {
  const flow = useOrderLifecycle(order, can);
  return (
    <div className="mb-5 space-y-3 empty:hidden">
      {/* An order cancelled before anything happened has the one step the header already names */}
      {flow.steps.length > 1 && (
        <LifecycleSteps
          label={ORDER_DOCUMENT_LABELS.lifecycle}
          steps={flow.steps}
          current={flow.current}
          alerts={flow.alerts}
          endTone={flow.endTone}
        />
      )}
      <Milestones order={order} />
    </div>
  );
}
