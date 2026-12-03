"use client";

import { UI_LABELS } from "@/constants";

import { BinLabel } from "./BinLabel";
import { Beam, Upright } from "./rack-parts";

import type { LayoutShelf } from "@/features/warehouse-map/types";

const P = UI_LABELS.warehouseMap.panel;
/** Cột số tầng (2.75rem) + khe (0.75rem): mép trái khung kệ. */
const RACK_LEFT = "left-[3.5rem]";

/**
 * Mặt đứng kệ như kệ thật: hai cột đứng đục lỗ, mỗi tầng tựa trên một thanh dầm chắn bắt vào cột, tầng cao ở trên, chân
 * có tấm đế. Mỗi bin là một tem (QR + mã vị trí + Code 128, BR-10) dán trên tầng — giống nhãn ngoài kho, quét đối chiếu
 * được ngay. Chấm theo `effectiveStatus`; bin không dùng được tem mờ. Nguồn sự thật tồn vẫn là tồn theo vị trí (BR-05).
 */
export function ShelfLevelsGrid({
  shelf,
  binHref,
  highlight,
}: {
  shelf: LayoutShelf;
  /** Mã ô kệ cần làm (vd. ô kệ cất của chuyến) — tô viền + nền xanh. */
  highlight?: ReadonlySet<string>;
  /** Link chi tiết vị trí của một mã (Danh sách vị trí) — vắng thì mã chỉ là chữ. */
  binHref?: (code: string) => string;
}) {
  const levels = [...shelf.levels].sort((a, b) => b.levelIndex - a.levelIndex);
  if (levels.length === 0) return <p className="text-ink-tertiary text-xs">{P.noLevels}</p>;
  return (
    <div>
      <div className="relative">
        <Upright className={RACK_LEFT} />
        <Upright className="right-0" />
        <ol aria-label={P.levels} className="relative m-0 list-none p-0">
          {levels.map((level) => (
            <li
              key={level.id}
              aria-label={P.level(level.levelIndex)}
              className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3"
            >
              <div aria-hidden className="flex flex-col items-end justify-end pb-3">
                <span className="text-ink-tertiary text-[0.6875rem] leading-none">
                  {P.levelShort}
                </span>
                <span className="text-ink-primary text-xl leading-tight font-semibold tabular-nums">
                  {level.levelIndex}
                </span>
              </div>
              <div className="pt-4">
                <div className="bg-bg-subtle mx-3.5 px-3 pt-0.5">
                  {level.bins.length === 0 ? (
                    <p className="text-ink-tertiary py-3 text-xs">{P.noBins}</p>
                  ) : (
                    <ul className="m-0 flex list-none flex-wrap justify-between gap-2 p-0">
                      {level.bins.map((bin) => (
                        <li
                          key={bin.id}
                          title={
                            highlight?.has(bin.locationCode)
                              ? P.routeTarget(bin.locationCode)
                              : undefined
                          }
                          className={
                            highlight?.has(bin.locationCode)
                              ? "ring-positive bg-positive/10 w-[11.5rem] rounded-[var(--r-sm)] ring-2"
                              : "w-[11.5rem]"
                          }
                        >
                          <BinLabel
                            code={bin.locationCode}
                            effectiveStatus={bin.effectiveStatus}
                            usable={bin.usable}
                            href={binHref?.(bin.locationCode)}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <Beam />
              </div>
            </li>
          ))}
        </ol>
      </div>
      {/* Chân kệ: tấm đế dưới hai cột + vạch sàn */}
      <div aria-hidden className="relative ml-[3.5rem] h-2">
        <div className="bg-ink-primary absolute top-0 -left-1 h-1.5 w-[22px] rounded-[1px]" />
        <div className="bg-ink-primary absolute top-0 -right-1 h-1.5 w-[22px] rounded-[1px]" />
        <div className="bg-border-strong absolute inset-x-[-0.5rem] bottom-0 h-px" />
      </div>
    </div>
  );
}
