"use client";

import { cn } from "cn";

import { PICK_LINE_LABELS, UI_LABELS } from "@/constants";
import { pickRoutePath } from "@/features/fulfillment/pick-route-selectors";
import { usePickRoute } from "@/features/fulfillment/queries";
import { Alert } from "@/components/shared/Alert";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { MONO, Section } from "../primitives";

import type { PickRoutePath } from "@/features/fulfillment/pick-route-selectors";
import type { ReactNode } from "react";

const L = PICK_LINE_LABELS.route;

/** Bản đồ lộ trình do trang ghép vào (feature bản đồ kho) — vắng thì chỉ có danh sách điểm dừng. */
export type PickRouteMapSlot = (warehouseId: string, path: PickRoutePath) => ReactNode;

/**
 * Lộ trình lấy hàng (docs 07 §1, BR-03.3, C17): điểm dừng theo thứ tự BE sắp, mỗi điểm một vị trí còn dòng Open.
 * Điểm đầu tiên nổi bật ("Đi tới tiếp theo"); bấm một điểm → `onShowLines` làm nổi các dòng của nó trong bảng. Vị trí
 * chưa có trên bản đồ vẫn liệt kê, không vẽ. `map` vắng / không điểm nào vẽ được → chỉ danh sách.
 */
export function PickRouteSection({
  taskId,
  enabled,
  map,
  onShowLines,
}: {
  taskId: string;
  enabled: boolean;
  map?: (path: PickRoutePath) => ReactNode;
  onShowLines: (lineIds: readonly string[]) => void;
}) {
  const route = usePickRoute(taskId, enabled);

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
      return <p className="text-positive text-[0.8125rem]">{L.allPicked}</p>;
    }
    const path = pickRoutePath(stops);
    const mapNode = map && path.stops.length > 0 ? map(path) : null;
    return (
      <div className={cn("grid gap-4", mapNode && "2xl:grid-cols-[minmax(0,1fr)_16rem]")}>
        {mapNode && <div className="min-w-0">{mapNode}</div>}
        {/* Cao tối đa bằng khung bản đồ (h-105) — task nhiều bin không đẩy bảng dòng xuống xa */}
        <ol className="border-border-default max-h-105 divide-y divide-(--table-line) self-start overflow-y-auto rounded-(--section-radius) border">
          {stops.map((stop, index) => (
            <li key={`${stop.sequence}-${stop.locationCode}`}>
              <button
                type="button"
                aria-label={`${L.stop(stop.sequence)} — ${stop.locationCode}`}
                onClick={() => onShowLines(stop.lineIds)}
                className={cn(
                  "hover:bg-bg-muted flex w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline-2",
                  index === 0 && "bg-dot-info/10",
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs",
                    MONO,
                    index === 0 ? "bg-dot-info text-ink-inverse" : "bg-bg-muted text-ink-secondary",
                  )}
                  aria-hidden
                >
                  {stop.sequence}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`text-ink-primary block text-[0.8125rem] font-semibold ${MONO}`}>
                    {stop.locationCode}
                  </span>
                  <span className="text-ink-tertiary block text-xs">
                    {L.cartons(stop.lineIds.length)}
                    {index === 0 && ` · ${L.next}`}
                    {/* Theo toạ độ, không theo chấm trên bản đồ: điểm cùng điểm đứng đã gộp vào chấm đầu nhóm */}
                    {(stop.x == null || stop.y == null) && ` · ${L.noMap}`}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <Section title={L.title} description={L.note}>
      {body()}
    </Section>
  );
}
