"use client";

import { useState } from "react";

import { PICK_LINE_LABELS } from "@/constants";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { ApiError } from "@/lib/api/error";
import { confirmLineError } from "@/features/fulfillment/pick-line-errors";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { useConfirmPickLine } from "@/features/fulfillment/pick-line-mutations";
import { toast } from "@/components/shared/Toast";

import type { PickLine } from "@/features/fulfillment/types";

const C = PICK_LINE_LABELS.confirmRow;

/**
 * Xác nhận lấy trên bảng, không quét: gửi cùng nội dung như quét LPN (`{locationCode, lpn}` của dòng — BR-04, BR-10),
 * nên BE kiểm như nhau (chỉ người được gán, dòng còn Open). "Lấy hết" xác nhận LẦN LƯỢT từng dòng còn chờ (không có API
 * hàng loạt); dòng đã lấy ở máy khác (PICK_LINE_NOT_OPEN) bỏ qua. UI-only — Backend phải re-check (BR-04).
 */
export function useConfirmPickRows(taskId: string) {
  const confirm = useConfirmPickLine();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const mark = (lineId: string, on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      if (on) next.add(lineId);
      else next.delete(lineId);
      return next;
    });

  /** `true` khi dòng đã lấy (kể cả đã lấy từ trước); lỗi khác → toast, `false`. */
  const confirmLine = async (line: PickLine, quiet = false): Promise<boolean> => {
    if (!line.lpn) return false;
    const values = { locationCode: line.locationCode, lpn: line.lpn };
    const attempt = createIdempotencyAttempt();
    mark(line.lineId, true);
    try {
      await confirm.mutateAsync({
        taskId,
        lineId: line.lineId,
        values,
        idempotencyKey: attempt.keyFor({ lineId: line.lineId, ...values }),
      });
      return true;
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === "PICK_LINE_NOT_OPEN") return true;
      if (!quiet) toast.error(confirmLineError(error, line).message);
      return false;
    } finally {
      mark(line.lineId, false);
    }
  };

  const confirmAll = async (lines: readonly PickLine[]) => {
    const open = lines.filter((line) => isConfirmableLine(line) && !!line.lpn);
    let done = 0;
    let failed = 0;
    setProgress({ done: 0, total: open.length });
    for (const line of open) {
      if (await confirmLine(line, true)) done += 1;
      else failed += 1;
      setProgress({ done: done + failed, total: open.length });
    }
    setProgress(null);
    if (failed === 0) toast.success(C.allDone(done));
    else toast.error(C.partial(done, failed));
  };

  return {
    isBusy: (lineId: string) => busy.has(lineId),
    progress,
    confirmLine: (line: PickLine) => void confirmLine(line),
    confirmAll,
  };
}
