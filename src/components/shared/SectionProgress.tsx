import { Check } from "lucide-react";

import { SECTION_PROGRESS_LABELS as L } from "@/constants/labels-form-progress";

import { StatusTag } from "./StatusTag";

/** "✓ Xong" hoặc "Còn thiếu n" cạnh tiêu đề một phần form; `null` = phần không có ô bắt buộc nên không ghi gì. */
export function SectionProgress({ missing }: { missing: number | null }) {
  if (missing === null) return null;
  return missing === 0 ? (
    <StatusTag tone="positive">
      <Check className="size-3" aria-hidden="true" />
      {L.done}
    </StatusTag>
  ) : (
    <StatusTag tone="warning">{L.missing(missing)}</StatusTag>
  );
}

/** Số thứ tự của một phần form, trong vòng tròn trước tiêu đề. */
export function SectionStep({ step }: { step: number }) {
  return (
    <span
      aria-hidden="true"
      className="bg-accent-text text-ink-inverse inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums"
    >
      {step}
    </span>
  );
}
