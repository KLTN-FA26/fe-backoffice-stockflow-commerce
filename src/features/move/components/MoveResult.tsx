"use client";

import { useEffect, useRef } from "react";

import { MOVE_LABELS } from "@/constants/move";

import { Alert } from "@/components/shared/Alert";

import type { MoveGroupFailure } from "../use-move-batch";
import type { MovedCarton } from "../types";

/**
 * Kết quả gửi bảng lệnh: mỗi đích một dòng "Đã chuyển N thùng tới X" (BE `MovedStockPackageResponse`), và mỗi đích bị
 * từ chối một dòng lý do — các thùng đó còn lại trong bảng để sửa. Nút gửi ở thanh dưới nên kết quả tự cuộn vào giữa màn
 * (người gửi có thể đang ở bản đồ cuối trang).
 */
export function MoveResult({
  moved,
  failures,
}: {
  moved: readonly MovedCarton[];
  failures: readonly MoveGroupFailure[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const answered = moved.length > 0 || failures.length > 0;
  useEffect(() => {
    if (answered) ref.current?.scrollIntoView?.({ block: "center" });
  }, [answered]);
  const byTo = new Map<string, number>();
  for (const carton of moved)
    byTo.set(carton.locationCode, (byTo.get(carton.locationCode) ?? 0) + 1);
  return (
    <div ref={ref} className="space-y-2">
      {byTo.size > 0 && (
        <div role="status">
          <Alert tone="info" title={MOVE_LABELS.resultTitle}>
            <ul className="space-y-0.5">
              {[...byTo].map(([to, count]) => (
                <li key={to}>{MOVE_LABELS.resultSummary(count, to)}</li>
              ))}
            </ul>
          </Alert>
        </div>
      )}
      {failures.length > 0 && (
        <Alert tone="danger" title={MOVE_LABELS.failedTitle}>
          <ul className="space-y-0.5">
            {failures.map((failure) => (
              <li key={failure.toLocation}>
                {MOVE_LABELS.failedGroup(failure.lpns.length, failure.toLocation, failure.detail)}
                {failure.traceId && (
                  <span className="text-ink-tertiary text-xs">
                    {" "}
                    · {MOVE_LABELS.trace}: {failure.traceId}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Alert>
      )}
    </div>
  );
}
