"use client";

import { ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { ASSISTANT_NEXT_STEPS_LABELS as L } from "@/constants/labels-assistant-slots";

import { ToneDot } from "@/components/shared/column-helpers";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { useAssistantGate } from "../../gate";
import { useNextSteps } from "../../queries";
import { isForbidden, nextStepsState } from "../../selectors";
import { CompactError, CompactLine, CompactSkeleton, NextStepsBody } from "./next-steps-parts";

/**
 * "Vì sao đơn chưa chạy?" (contract §1.1) — khe `assistantSlot` của chi tiết đơn, đặt ngay sau khung hồ sơ, trước thanh
 * tab (chủ dự án chốt: dữ liệu dùng thường xuyên hiện thẳng — backoffice-erp-ui B12). Gợi ý của trợ lý, không đổi gì trên
 * đơn. Phần chưa kiểm được hiện "Chưa kiểm được: …", không bao giờ "không có gì chặn".
 *
 * Không làm nhảy các khối cũ: đang tải, lỗi, đơn chạy bình thường, đơn không còn chạy đều là MỘT dòng gọn cùng chiều cao
 * (`NEXT_STEPS_LINE_CLASS`); chỉ khi có vướng mắc / phần chưa kiểm mới là panel đầy đủ. 403 → ẩn.
 */
export function NextStepsPanel({
  orderNumber,
  currency,
}: {
  orderNumber: string;
  /** Tiền tệ của đơn (`OrderResponse.currency`) — `amountDue` là số tiền đợt của đơn. */
  currency: string;
}) {
  // Backend phải re-check: `@RequiresPermission(sales-orders:READ)` + phạm vi kho như danh sách đơn
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.nextSteps);
  const query = useNextSteps(orderNumber, enabled);
  if (!enabled) return null;
  if (query.isPending) return <CompactSkeleton />;
  if (query.isError)
    return isForbidden(query.error) ? null : (
      <CompactError error={query.error} onRetry={() => void query.refetch()} />
    );
  const state = nextStepsState(query.data);
  if (state === "moving")
    return (
      <CompactLine>
        <ToneDot tone="positive" label={L.moving} />
      </CompactLine>
    );
  if (state === "notLive")
    return (
      <CompactLine>
        <ToneDot tone="muted" label={L.notLive(query.data.statusLabel)} />
      </CompactLine>
    );
  return (
    <div className="mb-5">
      <DetailPanel title={L.title} description={L.description}>
        <NextStepsBody steps={query.data} currency={currency} />
      </DetailPanel>
    </div>
  );
}
