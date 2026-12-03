"use client";

import { useState } from "react";
import { Loader2, ScanLine } from "lucide-react";

import { PUTAWAY_HELD_ORDER_LABELS } from "@/constants";
import {
  heldOrderProgress,
  lpnsToScan,
  orderStatusDisplay,
} from "@/features/putaway/redelivery-selectors";
import { tripErrorMessage } from "@/features/putaway/trip-errors";
import { useLoadTripCarton } from "@/features/putaway/trip-mutations";

import { Alert } from "@/components/shared/Alert";
import { EmptyState } from "@/components/shared/EmptyState";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";
import { HeldCartonList } from "./HeldCartonList";
import { useSequentialRun } from "./useSequentialRun";

import type { HeldOrder } from "@/features/putaway/types";

const L = PUTAWAY_HELD_ORDER_LABELS.drawer;

/**
 * Panel trượt từ phải: LPN của một đơn tạm giữ (WF-05 giao lại, chốt 2026-12-02). "Quét" trên dòng và "Quét tất cả" gửi
 * đúng lệnh quét LPN của màn lập chuyến (`POST /putaway-trips/{id}/cartons`) — BE giữ mọi luật quét (thùng chờ cất,
 * cùng kho, không trên chuyến khác); quét lại thùng đã có không đổi gì. "Quét tất cả" chạy lần lượt, bỏ thùng đã quét,
 * báo kết quả từng LPN. Panel đọc `order` mới nhất từ danh sách (đã invalidate sau mỗi lần quét).
 */
export function HeldOrderLpnDrawer({
  tripId,
  order,
  open,
  onClose,
  onStale,
}: {
  tripId: string;
  order: HeldOrder | undefined;
  open: boolean;
  onClose: () => void;
  onStale: () => void;
}) {
  const load = useLoadTripCarton();
  const { run, progress, running } = useSequentialRun();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<{ ok: number; failed: number } | null>(null);
  const busy = running || load.isPending;

  const failed = (lpn: string, error: unknown) => {
    const result = tripErrorMessage(error);
    if (result.stale) onStale();
    setErrors((prev) => ({ ...prev, [lpn]: result.message }));
  };
  const scanOne = (lpn: string) => {
    if (busy) return;
    setErrors(({ [lpn]: _dropped, ...rest }) => rest);
    load.mutate({ tripId, lpn }, { onError: (error) => failed(lpn, error) });
  };
  const scanAll = async () => {
    if (!order || busy) return;
    setSummary(null);
    const results = await run(
      lpnsToScan(order),
      (lpn) => load.mutateAsync({ tripId, lpn }),
      (error) => tripErrorMessage(error).message,
    );
    setErrors(
      Object.fromEntries(results.filter((r) => !r.ok).map((r) => [r.key, r.message ?? ""])),
    );
    setSummary({
      ok: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
    });
  };

  const progressNow = order ? heldOrderProgress(order) : null;
  const toScan = order ? lpnsToScan(order) : [];
  const footer = order && (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-secondary text-xs" aria-live="polite">
        {progress
          ? L.scanningAll(progress.done, progress.total)
          : progressNow && L.scanned(progressNow.scanned, progressNow.total)}
      </span>
      <Button type="button" disabled={busy || toScan.length === 0} onClick={() => void scanAll()}>
        {running ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <ScanLine className="size-4" aria-hidden />
        )}
        {L.scanAll}
      </Button>
    </div>
  );

  return (
    <SlideOverPanel
      open={open}
      onClose={onClose}
      monoTitle
      title={order?.orderNumber ?? ""}
      subtitle={
        order ? L.eligibleCount(progressNow?.total ?? 0) : PUTAWAY_HELD_ORDER_LABELS.drawer.gone
      }
      badge={order && <StatusDot domain="order" status={orderStatusDisplay(order.status)} />}
      footer={footer}
    >
      {!order ? (
        <EmptyState title={L.gone} />
      ) : order.cartons.length === 0 ? (
        <EmptyState title={L.empty} />
      ) : (
        <div className="space-y-3">
          {summary && (
            <Alert tone={summary.failed > 0 ? "warning" : "info"}>
              {summary.failed > 0 ? L.resultFailed(summary.failed) : L.resultOk(summary.ok)}
            </Alert>
          )}
          {toScan.length === 0 && <p className="text-ink-tertiary text-xs">{L.allScanned}</p>}
          <HeldCartonList cartons={order.cartons} errors={errors} busy={busy} onScan={scanOne} />
        </div>
      )}
    </SlideOverPanel>
  );
}
