"use client";

import { ASSISTANT_LABELS } from "@/constants/labels-assistant";
import { FOLLOW_UPS_LABELS as L } from "@/constants/labels-assistant-lists";

import { useDraftProducerMessage } from "../../mutations";
import { assistantErrorMessage, isAssistantOff } from "../../selectors";
import { DraftDialog } from "../DraftDialog";

import type { FollowUpItem } from "../../types";

/**
 * Hộp "Soạn tin gửi nhà sản xuất" (contract §3.3 POST message-draft): chỉ mở được khi có `production-orders:UPDATE`
 * (bên gọi gate). Nháp gửi nhà sản xuất — không chứa khách, đơn hay giá (BE lo). Lỗi hiện trong hộp; trợ lý tắt ở BE
 * (503 `ASSISTANT_UNAVAILABLE`) → khoá nút soạn. Không có nút gửi.
 */
export function ProducerMessageDialog({
  item,
  onClose,
}: {
  item: FollowUpItem;
  onClose: () => void;
}) {
  const draft = useDraftProducerMessage();
  return (
    <DraftDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={L.draftTitle}
      description={
        // Mã lệnh sản xuất là mã → mono
        <>
          <span className="font-[family-name:var(--font-mono)]">{item.code}</span>
          {item.producer ? ` · ${item.producer}` : null}
        </>
      }
      draft={draft.data ?? null}
      isPending={draft.isPending}
      error={draft.error ? assistantErrorMessage(draft.error) : null}
      // Mỗi lần bấm là một lệnh mới (không Idempotency-Key — kế hoạch v2 §3 "Bản nháp")
      onGenerate={() => draft.mutate({ productionOrderId: item.productionOrderId })}
      canGenerate={!isAssistantOff(draft.error)}
      disabledReason={isAssistantOff(draft.error) ? ASSISTANT_LABELS.disabledTooltip : undefined}
    />
  );
}
