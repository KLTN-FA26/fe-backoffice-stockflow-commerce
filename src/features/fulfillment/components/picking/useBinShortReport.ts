"use client";

import { useState } from "react";

import { PICK_LINE_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { shortPickError } from "@/features/fulfillment/pick-line-errors";
import { useReportShortPick } from "@/features/fulfillment/pick-line-mutations";
import { toast } from "@/components/shared/Toast";

import type { IdempotencyAttempt } from "@/lib/api/idempotency";
import type { ShortPickReason } from "@/constants";
import type { PickLine } from "@/features/fulfillment/types";

/**
 * Báo thiếu nhiều thùng cùng bin: BE chỉ có `POST …/pick-lines/{lineId}/short` theo dòng nên gửi lần lượt. Mỗi dòng
 * giữ một `Idempotency-Key` theo nội dung — bấm lại sau lỗi mạng không tạo bản ghi trùng. Lỗi theo dòng (`errors`), sai
 * vị trí (`locationError`, quét lại tem bin — dừng, mọi thùng sau cũng sai). shortcut: gửi tuần tự, một dòng lỗi không hoàn tác
 * dòng đã ghi nhận — BE có API báo thiếu nhiều dòng một transaction thì đổi sang (issue #420).
 */
export function useBinShortReport(taskId: string) {
  const report = useReportShortPick();
  const [attempts] = useState(() => new Map<string, IdempotencyAttempt>());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [locationError, setLocationError] = useState<string | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [pending, setPending] = useState(false);

  const attemptOf = (lineId: string) => {
    const existing = attempts.get(lineId);
    if (existing) return existing;
    const created = createIdempotencyAttempt();
    attempts.set(lineId, created);
    return created;
  };

  /** Mỗi thùng gửi đúng mã bin của nó (BE kiểm vị trí theo từng dòng) — báo theo kệ gồm thùng ở nhiều bin. */
  async function submit(lines: readonly PickLine[], reason: ShortPickReason) {
    setPending(true);
    setErrors({});
    setLocationError(null);
    const done: string[] = [];
    const nextErrors: Record<string, string> = {};
    let locationRejected = false;
    for (const line of lines) {
      const attempt = attemptOf(line.lineId);
      const values = { locationCode: line.locationCode, reason };
      const idempotencyKey = attempt.keyFor({ lineId: line.lineId, ...values });
      try {
        await report.mutateAsync({ taskId, lineId: line.lineId, values, idempotencyKey });
        attempt.reset();
        done.push(line.lineId);
      } catch (error: unknown) {
        if (error instanceof ApiError) attempt.settle(error);
        else attempt.reset();
        const result = shortPickError(error, line);
        if (result.field === "locationCode") {
          // Sai vị trí thì mọi thùng còn lại cũng sai — dừng, quét lại tem bin
          locationRejected = true;
          setLocationError(result.message);
          setErrorSeq((n) => n + 1);
          break;
        }
        // Lỗi riêng của dòng (kể cả dòng đã đổi ở nơi khác — dữ liệu tự tải lại) → ghi ở dòng đó, gửi tiếp thùng khác
        nextErrors[line.lineId] = result.message;
      }
    }
    setErrors(nextErrors);
    setPending(false);
    if (done.length > 0) toast.success(PICK_LINE_LABELS.binShort.done(done.length));
    const allOk = done.length === lines.length;
    return { done, allOk, locationRejected };
  }

  return { submit, pending, errors, locationError, errorSeq };
}
