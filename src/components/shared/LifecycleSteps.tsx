"use client";

import { useState } from "react";
import { cn } from "cn";

import { stepWindow } from "./step-window";
import { StepFoldButton } from "./StepFoldButton";

const END_DOT = { danger: "bg-danger", muted: "bg-muted-tone" } as const;

/**
 * Vòng đời nằm ngang ở đầu khung hồ sơ: bước đã qua xanh, bước hiện tại nổi, bước sau mờ. Nhiều bước quá thì gập lại một
 * hàng (`stepWindow`), bấm "+N bước" để xem hết.
 */
export function LifecycleSteps({
  label,
  steps,
  current,
  notes,
  alerts,
  endTone,
}: {
  label: string;
  steps: readonly string[];
  /** Kết cục xấu của bước cuối (vd Từ chối → `danger`, Đã rút / Đã huỷ → `muted`): chấm và vạch dẫn tới nó đổi màu
   *  thay cho xanh "đã qua". */
  endTone?: "danger" | "muted";
  /** Chỉ số bước hiện tại; bằng `steps.length` = đã qua hết. */
  current: number;
  /** Ghi chú nhỏ cạnh từng bước (vd mốc thời gian), cùng thứ tự với `steps`. */
  notes?: readonly (string | null | undefined)[];
  /** Ghi chú chữ đỏ dưới một bước (chỉ số bước → chữ), vd "Giao hàng lại" — trang quyết định nội dung, component không
   *  biết nghiệp vụ. */
  alerts?: Readonly<Record<number, string>>;
}) {
  const [open, setOpen] = useState(false);
  const fold = stepWindow(steps.length, current, Object.keys(alerts ?? {}).map(Number));
  const shown = open || !fold ? { from: 0, to: steps.length } : fold;
  const list = (
    <ol aria-label={label} className="flex min-w-0 flex-wrap items-center gap-y-2">
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        const toned = endTone && done && index === steps.length - 1;
        return (
          <li
            key={step}
            aria-current={active ? "step" : undefined}
            hidden={index < shown.from || index >= shown.to}
            className="flex items-center"
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  active
                    ? "bg-accent ring-accent/25 ring-4"
                    : toned
                      ? END_DOT[endTone]
                      : done
                        ? "bg-positive"
                        : "bg-bg-muted ring-border-strong ring-1",
                )}
              />
              <span className="flex flex-col">
                <span
                  className={cn(
                    "text-[0.8125rem] whitespace-nowrap",
                    active
                      ? "text-ink-primary font-semibold"
                      : done
                        ? "text-ink-secondary"
                        : "text-ink-tertiary",
                  )}
                >
                  {step}
                </span>
                {alerts?.[index] && (
                  <span className="text-danger text-xs leading-tight font-medium whitespace-nowrap">
                    {alerts[index]}
                  </span>
                )}
              </span>
              {notes?.[index] && (
                <span className="text-ink-tertiary text-xs whitespace-nowrap tabular-nums">
                  {notes[index]}
                </span>
              )}
            </span>
            {index < shown.to - 1 && (
              <span
                aria-hidden
                className={cn(
                  "mx-3 h-px w-8 shrink-0",
                  endTone && index + 1 === steps.length - 1 && current >= steps.length
                    ? END_DOT[endTone]
                    : index + 1 <= current
                      ? "bg-positive"
                      : "bg-border-default",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
  if (!fold) return list;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
      {list}
      <StepFoldButton
        hidden={steps.length - (fold.to - fold.from)}
        open={open}
        onToggle={() => setOpen(!open)}
      />
    </div>
  );
}
