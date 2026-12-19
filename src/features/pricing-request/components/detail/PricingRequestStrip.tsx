import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_STATUS_LABELS,
} from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_FLOW } from "@/constants/quote-costing";
import { formatDateTime } from "@/lib/format";

import { LifecycleSteps } from "@/components/shared/ObjectPage";

import { stripPosition } from "../../selectors";

import type { PricingRequest } from "../../types";

/** chờ chọn xưởng và kho → chờ giá vốn → đã có giá → đã lập báo giá; trả lại / huỷ / thay thế đứng ở bước đã rời. */
export function PricingRequestStrip({ request }: { request: PricingRequest }) {
  const position = stripPosition(request);
  const notes = [
    request.route ? formatDateTime(request.route.lockedAt) : formatDateTime(request.routeDueAt),
    request.costed
      ? formatDateTime(request.costed.at)
      : request.costDueAt
        ? formatDateTime(request.costDueAt)
        : null,
    null,
    null,
  ];
  return (
    <LifecycleSteps
      label={D.stripLabel}
      steps={PRICING_REQUEST_FLOW.map((status) => PRICING_REQUEST_STATUS_LABELS[status])}
      current={position.current}
      endTone={position.endTone}
      notes={notes}
      alerts={position.alert ? { [position.alert.index]: position.alert.text } : undefined}
    />
  );
}
