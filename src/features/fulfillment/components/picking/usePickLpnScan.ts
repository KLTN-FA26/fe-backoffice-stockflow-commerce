import { useRef, useState } from "react";

import { PICK_LINE_ERROR_MESSAGES, PICK_LINE_STATUS } from "@/constants";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { ApiError } from "@/lib/api/error";
import { confirmLineError } from "@/features/fulfillment/pick-line-errors";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { useConfirmPickLine } from "@/features/fulfillment/pick-line-mutations";
import { sameScannedCode } from "@/features/fulfillment/pick-line-selectors";
import { toast } from "@/components/shared/Toast";

import type { IdempotencyAttempt } from "@/lib/api/idempotency";
import type { ScanFeedback } from "@/components/backoffice/ScanInput";
import type { PickLine } from "@/features/fulfillment/types";

const M = PICK_LINE_ERROR_MESSAGES;

/** Thùng đã rời bin (lấy / về khu chờ xuất / chờ trả về kệ) — quét lại báo "đã lấy rồi". */
const TAKEN: ReadonlySet<string> = new Set([
  PICK_LINE_STATUS.PICKED,
  PICK_LINE_STATUS.STAGED,
  PICK_LINE_STATUS.PUT_BACK,
]);

/**
 * Xác nhận lấy hàng chỉ bằng LPN (PICK-LPN-0303): một ô quét cho cả nhiệm vụ, không chọn dòng, không quét vị trí. LPN
 * khớp thùng của một dòng còn chờ lấy (thứ tự nào cũng được) → xác nhận dòng đó ngay, gửi kèm `locationCode` của chính
 * dòng (BE vẫn đòi trường này; gửi vị trí của dòng thì đúng với cả BE cũ lẫn BE đã cho bỏ). Thùng đã lấy / mã lạ → báo
 * tại ô, không gọi BE. Mỗi dòng một `Idempotency-Key` theo nội dung; đang gửi dở một thùng thì bỏ qua lần quét lặp
 * của thùng đó nhưng vẫn nhận thùng khác (máy quét quét liên tục). Lỗi dữ liệu cũ → toast + tải lại (`withStaleRefetch`).
 */
export function usePickLpnScan({
  taskId,
  lines,
  onConfirmed,
}: {
  taskId: string;
  lines: readonly PickLine[] | undefined;
  onConfirmed: (line: PickLine) => void;
}) {
  const confirm = useConfirmPickLine();
  const attempts = useRef(new Map<string, IdempotencyAttempt>());
  const inFlight = useRef(new Set<string>());
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [pending, setPending] = useState(0);
  const reject = (message: string) =>
    setFeedback((prev) => ({ tone: "danger", message, seq: (prev?.seq ?? 0) + 1 }));

  const onScan = (code: string) => {
    const matches = (lines ?? []).filter((line) => !!line.lpn && sameScannedCode(code, line.lpn));
    const target = matches.find(isConfirmableLine);
    if (!target?.lpn) {
      reject(matches.some((line) => TAKEN.has(line.status)) ? M.alreadyPicked : M.notInTask);
      return;
    }
    if (inFlight.current.has(target.lineId)) return;
    inFlight.current.add(target.lineId);
    setPending((n) => n + 1);
    setFeedback(null);

    const attempt = attempts.current.get(target.lineId) ?? createIdempotencyAttempt();
    attempts.current.set(target.lineId, attempt);
    // Gửi LPN và vị trí đúng của dòng (không phải chữ vừa quét: BE so chữ hoa, bỏ khoảng trắng)
    const values = { locationCode: target.locationCode, lpn: target.lpn };
    confirm
      .mutateAsync({
        taskId,
        lineId: target.lineId,
        values,
        idempotencyKey: attempt.keyFor({ lineId: target.lineId, ...values }),
      })
      .then(
        () => {
          attempt.reset();
          onConfirmed(target);
        },
        (error: unknown) => {
          if (error instanceof ApiError) attempt.settle(error);
          else attempt.reset();
          const result = confirmLineError(error, target);
          if (result.stale) toast.error(result.message);
          else reject(result.message);
        },
      )
      .finally(() => {
        inFlight.current.delete(target.lineId);
        setPending((n) => n - 1);
      });
  };

  return { onScan, pending: pending > 0, feedback };
}

export type PickLpnScan = ReturnType<typeof usePickLpnScan>;
