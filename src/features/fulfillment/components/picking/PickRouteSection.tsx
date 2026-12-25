"use client";

import { cn } from "cn";

import { PICK_LINE_LABELS, UI_LABELS } from "@/constants";
import { pickRoutePath } from "@/features/fulfillment/pick-route-selectors";
import { usePickRoute } from "@/features/fulfillment/queries";
import { Alert } from "@/components/shared/Alert";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { MONO, Section } from "../primitives";
import { NextStopLine } from "./NextStopLine";

import type { PickWalk } from "@/features/fulfillment/pick-line-api";
import type { PickRoutePath } from "@/features/fulfillment/pick-route-selectors";
import type { ReactNode } from "react";

const L = PICK_LINE_LABELS.route;

/** Bản đồ lộ trình do trang ghép vào (feature bản đồ kho) — vắng thì chỉ có danh sách điểm dừng. */
/** Kệ đang mở trên bản đồ (cùng hình dạng `RouteShelfRef` của bản đồ kho). */
export interface PickShelfRef {
  code: string;
  binCodes: readonly string[];
}

export type PickRouteMapSlot = (
  warehouseId: string,
  path: PickRoutePath,
  handlers?: {
    /** Bấm bin cần tới trên bản đồ. */
    onTargetClick?: (locationCode: string) => void;
    /** Nút hành động cả kệ (báo thiếu nhiều thùng của kệ). */
    shelfAction?: (shelf: PickShelfRef) => ReactNode;
  },
) => ReactNode;

/**
 * Lộ trình lấy hàng (docs 07 §1, BR-03.3, C17): điểm dừng theo thứ tự BE sắp, mỗi điểm một vị trí còn dòng Open.
 * Điểm đầu tiên nổi bật ("Đi tới tiếp theo"); bấm một điểm → `onShowLines` làm nổi các dòng của nó trong bảng. Vị trí
 * chưa có trên bản đồ vẫn liệt kê, không vẽ. Có bản đồ thì một dòng trên bản đồ ghi điểm kế tiếp và mã thùng cần lấy ở đó.
 * `map` vắng / không điểm nào vẽ được → chỉ danh sách.
 */
export function PickRouteSection({
  taskId,
  enabled,
  map,
  onShowLines,
  walk,
  onChooseAgain,
  lpnOf,
}: {
  taskId: string;
  enabled: boolean;
  map?: (path: PickRoutePath) => ReactNode;
  onShowLines: (lineIds: readonly string[]) => void;
  /** Lượt đang đi: chỉ các thùng đã chọn / n thùng gần nhất (BE #579). */
  walk?: PickWalk;
  /** Quay lại màn chọn thùng (chọn lại hoặc chọn lượt tiếp). */
  onChooseAgain?: () => void;
  /** LPN theo lineId — bấm kệ trên bản đồ thì thấy thùng nào ở bin nào. */
  lpnOf?: (lineId: string) => string | null | undefined;
}) {
  const route = usePickRoute(taskId, enabled, walk);
  const chooseAgain = (label: string) =>
    onChooseAgain && (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onChooseAgain}
        className="h-(--action-h) rounded-(--action-radius) px-(--action-px)"
      >
        {label}
      </Button>
    );

  function body() {
    if (route.isError) {
      return (
        <Alert tone="danger" title={L.loadError}>
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0 align-baseline"
            onClick={() => void route.refetch()}
          >
            {UI_LABELS.common.retry}
          </Button>
        </Alert>
      );
    }
    if (route.isPending) return <Skeleton className="h-24 w-full" />;
    const stops = route.data;
    if (stops.length === 0) {
      return (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-positive-ink text-[0.8125rem]">{walk ? L.walkDone : L.empty}</p>
          {chooseAgain(L.nextWalk)}
        </div>
      );
    }
    const path = pickRoutePath(stops, lpnOf);
    const mapNode = map && path.stops.length > 0 ? map(path) : null;
    // Có bản đồ → bấm kệ để xem bin cần tới; danh sách chỉ còn điểm bản đồ không vẽ được (BE: liệt kê, không vẽ).
    // Không có bản đồ (thiếu quyền / chưa có toạ độ) → danh sách đủ là cách duy nhất để thấy lộ trình.
    const listed = mapNode ? stops.filter((stop) => stop.x == null || stop.y == null) : stops;
    const [next] = stops;
    return (
      <div className="grid gap-4">
        {mapNode && (
          <div className="min-w-0 space-y-2">
            {next && <NextStopLine stop={next} lpnOf={lpnOf} />}
            {mapNode}
          </div>
        )}
        {listed.length > 0 && (
          <ol className="border-border-default max-h-105 divide-y divide-(--table-line) self-start overflow-y-auto rounded-(--section-radius) border">
            {listed.map((stop) => (
              <li key={`${stop.sequence}-${stop.locationCode}`}>
                <button
                  type="button"
                  aria-label={`${L.stop(stop.sequence)} — ${stop.locationCode}`}
                  onClick={() => onShowLines(stop.lineIds)}
                  className={cn(
                    "hover:bg-bg-muted flex w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline-2",
                    stop === stops[0] && "bg-dot-info/10",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-xs",
                      MONO,
                      stop === stops[0]
                        ? "bg-dot-info text-ink-inverse"
                        : "bg-bg-muted text-ink-secondary",
                    )}
                    aria-hidden
                  >
                    {stop.sequence}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`text-ink-primary block text-[0.8125rem] font-semibold ${MONO}`}
                    >
                      {stop.locationCode}
                    </span>
                    <span className="text-ink-tertiary block text-xs">
                      {L.cartons(stop.lineIds.length)}
                      {stop === stops[0] && ` · ${L.next}`}
                      {/* Theo toạ độ, không theo chấm trên bản đồ: điểm cùng điểm đứng đã gộp vào chấm đầu nhóm */}
                      {(stop.x == null || stop.y == null) && ` · ${L.noMap}`}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  }

  return (
    <Section bare title={L.title} description={L.note} actions={chooseAgain(L.chooseAgain)}>
      {body()}
    </Section>
  );
}
