"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";

import { CHAT_SNOOZE_LABELS as L, CHAT_SNOOZE_PRESETS } from "@/constants/labels-chat-actions";
import { formatDateTime } from "@/lib/format/date";
import { vietnamLocalToInstant } from "@/lib/format/date-input";
import { DateTimePicker } from "@/components/shared/DateTimePicker";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField } from "@/components/shared/FormField";
import { SegmentedControl } from "@/components/shared/SegmentedControl";

import { Button } from "@/components/ui/button";

import { useChatFailure } from "../../mutations";
import { useSnooze } from "../../mutations-workspace";
import { snoozeInputSchema } from "../../schemas";
import { snoozePresetTime } from "../../snooze";

import type { ChatSnoozePreset } from "@/constants/labels-chat-actions";

/** Four quick choices on the segmented control (2–4 values, UX audit R2); "Chọn giờ…" opens the field. */
const QUICK = CHAT_SNOOZE_PRESETS.filter((preset) => preset !== "CUSTOM");

function SnoozeForm({ conversationId, onClose }: { conversationId: string; onClose: () => void }) {
  const snooze = useSnooze();
  const failure = useChatFailure();
  const [preset, setPreset] = useState<ChatSnoozePreset>("IN_3H");
  const [custom, setCustom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const until = preset === "CUSTOM" ? custom : (snoozePresetTime(preset, new Date()) ?? "");
  // D8: between now + 5 min and now + 30 days — the BE says it again (400 refusal.chat.snoozeWindow)
  const check = snoozeInputSchema().safeParse({ until });
  const windowError = until && !check.success ? check.error.issues[0]?.message : undefined;
  return (
    <FormDialogBody
      title={L.title}
      description={L.description}
      submitLabel={L.submit}
      canSubmit={check.success}
      isPending={snooze.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() =>
        snooze.mutate(
          { id: conversationId, until: vietnamLocalToInstant(until) },
          { onSuccess: onClose, onError: (failed) => setError(failure(failed)) },
        )
      }
    >
      <SegmentedControl
        label={L.title}
        value={preset === "CUSTOM" ? undefined : preset}
        onChange={setPreset}
        columns={2}
        options={QUICK.map((value) => ({ value, label: L.presets[value] }))}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-pressed={preset === "CUSTOM"}
        className="w-full rounded-[var(--r-sm)]"
        onClick={() => setPreset("CUSTOM")}
      >
        <CalendarClock aria-hidden className="size-3.5" /> {L.presets.CUSTOM}
      </Button>
      {preset === "CUSTOM" ? (
        <FormField id="snooze-until" label={L.custom} required error={windowError} hint={L.window}>
          <DateTimePicker
            id="snooze-until"
            value={custom}
            onChange={setCustom}
            showReason={false}
            aria-invalid={!!windowError}
            aria-describedby={windowError ? "snooze-until-error" : "snooze-until-hint"}
          />
        </FormField>
      ) : (
        until && (
          <p className="text-ink-secondary text-[0.8125rem] tabular-nums">
            {formatDateTime(vietnamLocalToInstant(until))}
          </p>
        )
      )}
    </FormDialogBody>
  );
}

/** D8 "Nhắc tôi sau…": the assigned agent's own reminder; the customer sees nothing and the SLA clocks keep running. */
export function SnoozeDialog({
  conversationId,
  open,
  onOpenChange,
}: {
  conversationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open && <SnoozeForm conversationId={conversationId} onClose={() => onOpenChange(false)} />}
    </FormDialog>
  );
}
