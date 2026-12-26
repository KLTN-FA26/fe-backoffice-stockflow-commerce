import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_STATUS_LABELS,
} from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_FLOW } from "@/constants/quote-costing";

import { LifecycleSteps } from "@/components/shared/ObjectPage";

import { stripView } from "../../detail-view";

import type { PricingRequest } from "../../types";

/** chờ xác nhận đáp ứng → chờ giá vốn → đã có giá → đã lập báo giá; trả lại / huỷ / thay thế đứng ở bước đã rời. */
export function PricingRequestStrip({ request }: { request: PricingRequest }) {
  const { current, endTone, notes, alert } = stripView(request);
  return (
    <LifecycleSteps
      label={D.stripLabel}
      steps={PRICING_REQUEST_FLOW.map((status) => PRICING_REQUEST_STATUS_LABELS[status])}
      current={current}
      endTone={endTone}
      notes={notes}
      alerts={alert ? { [alert.index]: alert.text } : undefined}
    />
  );
}
