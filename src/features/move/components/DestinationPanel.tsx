import { MapPin, X } from "lucide-react";

import { MOVE_LABELS } from "@/constants/move";

import { Button } from "@/components/ui/button";

import { BinSuggestions } from "./BinSuggestions";
import { MoveFields } from "./MoveFields";

import type { UseFormReturn } from "react-hook-form";
import type { BinSuggestions as Suggestions, MoveCreateInput } from "../types";

/**
 * Bước 2 của bảng lệnh (docs 11 §4.1 bước 2): đích đang chọn hiện to ở đầu (chọn trên bản đồ, bin gợi ý hoặc quét mã),
 * bin gợi ý một chạm (BE #412), ô quét / gõ mã vị trí để thay. Gợi ý chỉ để tham khảo.
 */
export function DestinationPanel({
  form,
  destinations,
  problem,
  suggestions,
  value,
  disabled,
  onPick,
}: {
  form: UseFormReturn<MoveCreateInput>;
  destinations: readonly string[];
  problem: string | null;
  suggestions: {
    hasCartons: boolean;
    data: Suggestions | undefined;
    isLoading: boolean;
    isError: boolean;
  };
  value: string;
  disabled: boolean;
  onPick: (code: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-4">
      <div
        role="status"
        aria-label={MOVE_LABELS.toLocation}
        className={`flex min-h-14 items-center gap-3 rounded-(--r-md) border px-3 py-2 ${
          value
            ? "border-dot-positive bg-positive/10"
            : "border-border-default bg-bg-subtle border-dashed"
        }`}
      >
        <MapPin
          className={`size-4 shrink-0 ${value ? "text-dot-positive" : "text-ink-tertiary"}`}
          aria-hidden
        />
        {value ? (
          <>
            <span className="text-ink-primary min-w-0 flex-1 truncate font-[family-name:var(--font-mono)] text-lg font-semibold">
              {value}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled}
              onClick={() => onPick("")}
            >
              <X className="size-3.5" aria-hidden /> {MOVE_LABELS.clearDestination}
            </Button>
          </>
        ) : (
          <span className="text-ink-secondary text-[0.8125rem]">
            {MOVE_LABELS.destinationEmpty}
          </span>
        )}
      </div>
      <BinSuggestions {...suggestions} value={value} disabled={disabled} onChoose={onPick} />
      <MoveFields
        form={form}
        destinations={destinations}
        problem={problem}
        value={value}
        disabled={disabled}
        onPick={onPick}
      />
    </div>
  );
}
