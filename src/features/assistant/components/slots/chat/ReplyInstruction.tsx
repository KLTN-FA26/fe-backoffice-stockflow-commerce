import { useId } from "react";

import { ASSISTANT_LIMITS } from "@/constants/assistant";
import { ASSISTANT_VALIDATION_MESSAGES } from "@/constants/labels-assistant";
import { ASSISTANT_CHAT_LABELS as L } from "@/constants/labels-assistant-slots";

import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Textarea } from "@/components/ui/textarea";

const MAX = ASSISTANT_LIMITS.instructionMax;

/** Hướng dẫn dài hơn giới hạn của BE (`ReplyDraftRequest @Size(max = 300)`) → khoá nút soạn, báo ngay dưới ô. */
export function instructionTooLong(value: string): boolean {
  return value.trim().length > MAX;
}

/** Ô hướng dẫn cho "Soạn trả lời" (contract §1.2 `instruction`, không bắt buộc). */
export function ReplyInstruction({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const tooLong = instructionTooLong(value);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={FIELD_LABEL_CLASS}>
        {L.instruction}
      </label>
      <Textarea
        id={id}
        value={value}
        rows={2}
        placeholder={L.instructionPlaceholder}
        aria-invalid={tooLong || undefined}
        aria-describedby={`${id}-count`}
        onChange={(event) => onChange(event.target.value)}
        className={FORM_TEXTAREA_CLASS}
      />
      <p id={`${id}-count`} className="flex justify-between gap-2 text-xs">
        <span aria-live="polite" className="text-danger">
          {tooLong ? ASSISTANT_VALIDATION_MESSAGES.instructionTooLong : null}
        </span>
        <span className="text-ink-tertiary font-[family-name:var(--font-mono)] tabular-nums">
          {L.instructionCount(value.trim().length, MAX)}
        </span>
      </p>
    </div>
  );
}
