"use client";

import { MOVE_LABELS, MOVE_LIMITS, MOVE_SUGGESTION_LIST_LABELS } from "@/constants/move";

import { Skeleton } from "@/components/ui/skeleton";

import { suggestionItems } from "../selectors";

import type { BinSuggestions as Suggestions } from "../types";

const NOTE_CLASS = "text-ink-tertiary text-xs";
const MONO = "font-[family-name:var(--font-mono)]";

/**
 * Bin gợi ý cạnh ô vị trí đích (BE #412, docs 11 BR-10): xếp hạng như màn cất hàng, kèm lý do + chỗ còn trống. Bấm
 * "Chọn" là đặt dòng đó làm đích. Không bin nào nhận → các khu OVERFLOW (docs 05 BR-13). Chỉ để tham khảo: lỗi / đang
 * tải không chặn gửi lệnh, vẫn quét hoặc gõ vị trí khác được.
 */
export function BinSuggestions({
  hasCartons,
  data,
  isLoading,
  isError,
  value,
  disabled,
  onChoose,
}: {
  hasCartons: boolean;
  data: Suggestions | undefined;
  isLoading: boolean;
  isError: boolean;
  /** Đích đang chọn (in hoa). */
  value: string;
  disabled: boolean;
  onChoose: (code: string) => void;
}) {
  return (
    <section aria-label={MOVE_LABELS.suggestionsTitle} className="space-y-1.5">
      <h3 className="text-ink-secondary text-xs font-medium">{MOVE_LABELS.suggestionsTitle}</h3>
      <Body
        hasCartons={hasCartons}
        data={data}
        isLoading={isLoading}
        isError={isError}
        value={value}
        disabled={disabled}
        onChoose={onChoose}
      />
    </section>
  );
}

function Body({
  hasCartons,
  data,
  isLoading,
  isError,
  value,
  disabled,
  onChoose,
}: Parameters<typeof BinSuggestions>[0]) {
  if (!hasCartons) return <p className={NOTE_CLASS}>{MOVE_LABELS.suggestionsIdle}</p>;
  if (isLoading)
    return (
      <div className="space-y-1" aria-label={MOVE_LABELS.suggestionsLoading} role="status">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    );
  if (isError || !data) return <p className={NOTE_CLASS}>{MOVE_LABELS.suggestionsUnavailable}</p>;
  if (data.suggestions.length > 0)
    return (
      <div className="space-y-1.5">
        {/* Chip một chạm, xếp hạng như màn cất hàng (#1 đậm nhất trên bản đồ); lý do + chỗ trống ở dòng nhỏ */}
        <ol className="flex flex-col gap-1.5">
          {suggestionItems(data.suggestions.slice(0, MOVE_LIMITS.suggestionChips)).map(
            (item, index) => {
              const chosen = item.locationCode === value;
              return (
                <li key={item.locationCode}>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={chosen}
                    aria-label={MOVE_SUGGESTION_LIST_LABELS.chooseBin(item.locationCode)}
                    onClick={() => onChoose(item.locationCode)}
                    className={`focus-visible:ring-border-strong flex w-full items-center gap-2 rounded-(--r-sm) border px-2.5 py-1.5 text-left focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed ${
                      chosen
                        ? "border-dot-positive bg-positive/10"
                        : "border-border-default bg-bg-surface hover:bg-bg-muted"
                    }`}
                  >
                    <span className="text-dot-info w-6 shrink-0 text-xs font-semibold tabular-nums">
                      #{index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`${MONO} text-ink-primary block text-[0.8125rem] font-medium`}
                      >
                        {item.locationCode}
                      </span>
                      <span className="text-ink-tertiary block truncate text-xs">
                        {[item.reason, item.freeVolume, item.freeWeight]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </button>
                </li>
              );
            },
          )}
        </ol>
        <p className={NOTE_CLASS}>{MOVE_LABELS.suggestionsHint}</p>
      </div>
    );
  return (
    <div className="space-y-1.5">
      <p className="text-ink-secondary text-xs">{MOVE_LABELS.suggestionsNone}</p>
      {data.overflowAreas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={NOTE_CLASS}>{MOVE_LABELS.suggestionsOverflow}</span>
          {data.overflowAreas.map((code) => (
            <button
              key={code}
              type="button"
              disabled={disabled}
              aria-pressed={code === value}
              aria-label={MOVE_LABELS.chooseOverflow(code)}
              onClick={() => onChoose(code)}
              className={`${MONO} border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted focus-visible:ring-border-strong aria-pressed:border-brand rounded-(--r-sm) border px-1.5 py-0.5 text-xs focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed`}
            >
              {code}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
