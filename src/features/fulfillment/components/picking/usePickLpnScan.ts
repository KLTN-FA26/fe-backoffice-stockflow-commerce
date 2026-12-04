import { useEffect, useRef, useState } from "react";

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

/** Thùng đã rời bin (lấy / về khu chờ xuất / chờ trả về kệ) — quét lại vẫn là quét thành công, không báo lỗi. */
const TAKEN: ReadonlySet<string> = new Set([
  PICK_LINE_STATUS.PICKED,
  PICK_LINE_STATUS.STAGED,
  PICK_LINE_STATUS.PUT_BACK,
]);

/**
 * Xác nhận lấy hàng chỉ bằng LPN (PICK-LPN-0303): một ô quét cho cả nhiệm vụ, không chọn dòng, không quét vị trí. LPN
 * khớp thùng của một dòng còn chờ lấy (thứ tự nào cũng được) → xác nhận dòng đó ngay, gửi kèm `locationCode` của chính
 * dòng (BE vẫn đòi trường này; gửi vị trí của dòng thì đúng với cả BE cũ lẫn BE đã cho bỏ). Mã lạ → báo lỗi tại ô, không
 * gọi BE. Thùng đã lấy rồi mà quét lại (để camera / máy quét ở đó lâu) vẫn là quét thành công: không lỗi, không gọi BE —
 * dòng xác nhận xong được đánh dấu đã lấy ngay tại máy (`doneLocal`) nên lần quét lặp đến trước khi danh sách tải lại
 * cũng không gửi POST thứ hai. BE trả PICK_LINE_NOT_OPEN (dòng đã đổi ở nơi khác) → tải lại im lặng, không toast.
 * Mỗi dòng một `Idempotency-Key` theo nội dung; đang gửi dở một thùng thì bỏ qua lần quét lặp của thùng đó nhưng vẫn
 * nhận thùng khác. Lỗi dữ liệu cũ khác → toast + tải lại (`withStaleRefetch`).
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
  // Dòng đã xác nhận xong ở máy này nhưng danh sách chưa kịp tải lại (còn "Open") — chặn POST thứ hai
  const doneLocal = useRef(new Set<string>());
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [pending, setPending] = useState(0);
  // Danh sách đã tải lại và dòng không còn "chờ lấy" (đã lấy, hoặc đã báo thiếu / đặt lại / huỷ ở nơi khác) → bỏ đánh
  // dấu tại máy, nguồn sự thật quay về dữ liệu BE: dòng không phải Đã lấy thì không bao giờ đọc là "Đã lấy thùng"
  useEffect(() => {
    for (const line of lines ?? []) {
      if (!isConfirmableLine(line)) doneLocal.current.delete(line.lineId);
    }
  }, [lines]);
  const reject = (message: string) =>
    setFeedback((prev) => ({ tone: "danger", message, seq: (prev?.seq ?? 0) + 1 }));

  const onScan = (code: string) => {
    const matches = (lines ?? []).filter((line) => !!line.lpn && sameScannedCode(code, line.lpn));
    // Dữ liệu tải lại là nguồn sự thật: dòng đã khác "chờ lấy" thì bỏ đánh dấu tại máy (phòng khi bản tải lại đến trước
    // lúc đánh dấu), để dòng bị đặt lại / báo thiếu ở nơi khác không bao giờ đọc là "Đã lấy thùng"
    for (const line of matches) if (!isConfirmableLine(line)) doneLocal.current.delete(line.lineId);
    const target = matches.find(
      (line) => isConfirmableLine(line) && !doneLocal.current.has(line.lineId),
    );
    if (!target?.lpn) {
      const taken = matches.find(
        (line) => TAKEN.has(line.status) || doneLocal.current.has(line.lineId),
      );
      if (taken)
        setFeedback((prev) => ({
          tone: "positive",
          message: M.alreadyPicked(taken.lpn ?? code),
          seq: (prev?.seq ?? 0) + 1,
        }));
      else reject(M.notInTask);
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
          doneLocal.current.add(target.lineId);
          onConfirmed(target);
        },
        (error: unknown) => {
          // Dòng không còn "chờ lấy" (đã lấy ở lần quét trước / máy khác): `withStaleRefetch` đã tải lại, không báo gì
          if (error instanceof ApiError && error.code === "PICK_LINE_NOT_OPEN") {
            attempt.reset();
            return;
          }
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
