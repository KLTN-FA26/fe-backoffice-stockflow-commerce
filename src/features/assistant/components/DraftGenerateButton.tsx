"use client";

import { Loader2, RefreshCw } from "lucide-react";

import { ASSISTANT_LABELS } from "@/constants/labels-assistant";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const L = ASSISTANT_LABELS.draft;

/**
 * Nút "Soạn" / "Soạn lại" của hộp nháp. Khoá (`canGenerate=false`) kèm `disabledReason` → tooltip giải thích (vd 503
 * `ASSISTANT_UNAVAILABLE` → "Trợ lý đang tắt", kế hoạch v2 §3). Nút khoá không nhận chuột → tooltip gắn lên `span` bọc
 * ngoài, có `tabIndex` để bàn phím cũng đọc được lý do.
 */
export function DraftGenerateButton({
  onGenerate,
  isPending,
  canGenerate = true,
  disabledReason,
  label,
  variant = "default",
}: {
  onGenerate: () => void;
  isPending: boolean;
  canGenerate?: boolean;
  disabledReason?: string;
  label: string;
  variant?: "default" | "outline";
}) {
  const button = (
    <Button
      type="button"
      size="sm"
      variant={variant}
      onClick={onGenerate}
      disabled={isPending || !canGenerate}
      className="rounded-(--r-md)"
    >
      {isPending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : (
        <RefreshCw className="size-3.5" aria-hidden />
      )}
      {isPending ? L.generating : label}
    </Button>
  );
  if (canGenerate || !disabledReason) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} aria-label={disabledReason} className="inline-flex rounded-(--r-md)">
          {button}
        </span>
      </TooltipTrigger>
      <TooltipContent>{disabledReason}</TooltipContent>
    </Tooltip>
  );
}
