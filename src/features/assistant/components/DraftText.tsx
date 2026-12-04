"use client";

import { useId } from "react";
import { cn } from "cn";

import { ASSISTANT_LABELS } from "@/constants/labels-assistant";

import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const L = ASSISTANT_LABELS.draft;

/** Ô sửa bản nháp: người dùng sửa trước khi sao chép / đưa vào ô gửi. */
export function DraftText({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-ink-primary text-[0.8125rem] font-medium">
        {L.textLabel}
      </Label>
      <Textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={8}
        className={cn(FORM_TEXTAREA_CLASS, "min-h-36 text-[0.875rem] leading-relaxed")}
      />
    </div>
  );
}
