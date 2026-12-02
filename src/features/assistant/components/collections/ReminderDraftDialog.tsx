"use client";

import { useId, useState } from "react";

import { REMINDER_TONES } from "@/constants/assistant";
import { ASSISTANT_LABELS, REMINDER_TONE_LABELS } from "@/constants/labels-assistant";
import { COLLECTIONS_LABELS as L } from "@/constants/labels-assistant-lists";

import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { useDraftReminder } from "../../mutations";
import { assistantErrorMessage, isAssistantOff } from "../../selectors";
import { DraftDialog } from "../DraftDialog";

import type { CollectionItem, ReminderDraftInput } from "../../types";

type Tone = ReminderDraftInput["tone"];

const TONE_OPTIONS = REMINDER_TONES.map((value) => ({
  value,
  label: REMINDER_TONE_LABELS[value],
}));

/**
 * Hộp "Soạn nhắc nợ" của một đợt (contract §2.2 POST reminder-draft): chọn giọng `GENTLE` / `FIRM`, rồi soạn. Lỗi hiện
 * trong hộp (`showErrorToast: false`), 409 `INSTALLMENT_NOT_DUE_SOON` / `INSTALLMENT_NOT_PAYABLE` có câu riêng. Trợ lý
 * tắt ở BE (503 `ASSISTANT_UNAVAILABLE`) → khoá nút soạn. Không có nút gửi — nháp để người dùng kiểm rồi tự gửi.
 */
export function ReminderDraftDialog({
  item,
  onClose,
}: {
  item: CollectionItem;
  onClose: () => void;
}) {
  const [tone, setTone] = useState<Tone>("GENTLE");
  const toneLabelId = useId();
  const draft = useDraftReminder();
  return (
    <DraftDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={L.draftTitle}
      description={
        // Số hợp đồng là mã → mono; phần chữ giữ như `draftDescription`
        <>
          <span className="font-[family-name:var(--font-mono)]">{item.contractNumber}</span>
          {[item.label, item.customer.name].filter(Boolean).map((part) => ` · ${part}`)}
        </>
      }
      draft={draft.data ?? null}
      isPending={draft.isPending}
      error={draft.error ? assistantErrorMessage(draft.error) : null}
      // Mỗi lần bấm là một lệnh mới (không Idempotency-Key — kế hoạch v2 §3 "Bản nháp")
      onGenerate={() => draft.mutate({ installmentId: item.installmentId, input: { tone } })}
      canGenerate={!isAssistantOff(draft.error)}
      disabledReason={isAssistantOff(draft.error) ? ASSISTANT_LABELS.disabledTooltip : undefined}
      controls={
        <div className="flex flex-wrap items-center gap-3">
          <span id={toneLabelId} className="text-ink-secondary text-[0.8125rem] font-medium">
            {L.toneLabel}
          </span>
          <SegmentedControl<Tone>
            labelledBy={toneLabelId}
            value={tone}
            onChange={setTone}
            options={TONE_OPTIONS}
            disabled={draft.isPending}
          />
        </div>
      }
    />
  );
}
