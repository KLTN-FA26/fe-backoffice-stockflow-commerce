import { useEffect, useRef, useState } from "react";

import { UI_LABELS } from "@/constants";
import { createIdempotencyAttempt } from "@/lib/api/idempotency";
import { ApiError } from "@/lib/api/error";
import { primeScanAudio } from "@/hooks/use-scan-tone";
import {
  labelCodeInputSchema,
  lpnInputSchema,
} from "@/features/fulfillment/carton-check-input-schemas";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { hasLabel } from "@/features/fulfillment/carton-check-lifecycle";
import { useCheckCarton, useScanCartonLabel } from "@/features/fulfillment/carton-check-mutations";
import { findCarton, isVerified } from "@/features/fulfillment/carton-check-selectors";

import { useScanFeedback } from "./useScanFeedback";

import type { ScanFeedback } from "@/components/backoffice/ScanInput";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const S = UI_LABELS.cartonCheck.pair;
/** Lỗi mạng / 5xx: tự gửi lại im lặng tối đa chừng này lần trước khi báo "Chưa gửi được". */
const SILENT_RETRIES = 2;
const RETRY_DELAY_MS = 700;

const isTransient = (error: unknown): boolean =>
  !(error instanceof ApiError) || error.status === 0 || error.status >= 500;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Chạy `run`; lỗi tạm thời (mất mạng, 5xx) thì thử lại im lặng — yêu cầu giữ nguyên nên BE không ghi hai lần. */
async function withSilentRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run();
    } catch (error: unknown) {
      if (attempt >= SILENT_RETRIES || !isTransient(error)) throw error;
      await sleep(RETRY_DELAY_MS);
    }
  }
}

/**
 * Kiểm thùng một bước (SPEC 02/12 §1.1): ô trên quét LPN → `carton-checks`; ô dưới quét mã nhãn vận chuyển →
 * `carton-label-scans`. Ô dưới khoá tới khi ô trên đạt, và khoá khi đơn treo (chưa in được nhãn) hoặc thùng chưa có
 * nhãn. Đạt thì xoá cả hai ô, con trỏ về ô trên, câu "Thùng … đã kiểm xong" hiện dưới ô trên. Lỗi hiện một câu ngắn
 * ngay dưới ô vừa quét — không toast; lỗi mạng tự thử lại im lặng. LPN có sẵn trong phiên thì mở ô dưới ngay (không
 * chờ mạng) để máy quét gửi liền hai mã không rơi ký tự; BE vẫn là nơi quyết (lỗi → quay lại ô trên).
 */
export function useCartonPairScan(session: CartonCheckSession, held: boolean) {
  const check = useCheckCarton();
  const scanLabel = useScanCartonLabel();
  const alive = useRef(true);
  const [lpnFeedback, showLpn] = useScanFeedback(alive);
  const [labelFeedback, showLabel] = useScanFeedback(alive);
  const [lpn, setLpn] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const latest = useRef(session);
  const checking = useRef<Promise<boolean> | null>(null);
  const attempt = useRef(createIdempotencyAttempt());

  useEffect(() => {
    latest.current = session;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const carton = lpn ? findCarton(session, lpn) : undefined;
  const labelLocked = !lpn || held || !carton || !hasLabel(carton);

  const reset = () => setLpn(null);

  /** Gửi `carton-checks`; true = BE nhận. Lỗi → câu dưới ô trên và quay về trạng thái chờ LPN. */
  const sendCheck = async (code: string): Promise<boolean> => {
    try {
      const next = await withSilentRetry(() =>
        check.mutateAsync({ taskId: latest.current.taskId, lpn: code }),
      );
      const done = findCarton(next, code);
      if (done && isVerified(done)) {
        // Thùng đã kiểm xong từ trước: không cần quét nhãn nữa
        setLpn(null);
        showLpn({ tone: "positive", message: S.alreadyDone });
      }
      return true;
    } catch (error: unknown) {
      setLpn(null);
      showLpn({
        tone: "danger",
        message: isTransient(error)
          ? S.notSent
          : `${code} — ${cartonCheckErrorMessage(error, { starterName: latest.current.startedByName })}`,
      });
      return false;
    }
  };

  const onScanLpn = (raw: string) => {
    primeScanAudio();
    const parsed = lpnInputSchema.safeParse(raw);
    if (!parsed.success) {
      showLpn({ tone: "danger", message: parsed.error.issues[0]?.message ?? S.lpnLabel });
      return;
    }
    const code = parsed.data;
    const known = findCarton(latest.current, code);
    const next = checking;
    const run = sendCheck(code);
    next.current = run;
    if (known) {
      // Có trong phiên → mở ô dưới ngay, kết quả BE tới sau
      setLpn(known.lpn);
      showLpn({ tone: "positive", message: "" });
    } else {
      void run.then((ok) => {
        if (ok && alive.current) setLpn(findCarton(latest.current, code)?.lpn ?? code);
      });
    }
  };

  const onScanLabel = async (raw: string) => {
    primeScanAudio();
    if (!lpn) return;
    const parsed = labelCodeInputSchema.safeParse(raw);
    if (!parsed.success) {
      showLabel({ tone: "danger", message: parsed.error.issues[0]?.message ?? S.labelLabel });
      return;
    }
    const labelCode = parsed.data;
    // Lần quét LPN của thùng này còn đang bay → chờ xong rồi mới ghép nhãn
    if (checking.current && !(await checking.current)) return;
    setPending(true);
    const request = { taskId: latest.current.taskId, lpn, labelCode };
    try {
      await withSilentRetry(() =>
        scanLabel.mutateAsync({ ...request, idempotencyKey: attempt.current.keyFor(request) }),
      );
      attempt.current.reset();
      setLpn(null);
      showLpn({ tone: "positive", message: S.done(lpn) });
    } catch (error: unknown) {
      if (error instanceof ApiError) attempt.current.settle(error);
      showLabel({
        tone: "danger",
        message: isTransient(error)
          ? S.notSent
          : cartonCheckErrorMessage(error, {
              starterName: latest.current.startedByName,
              scannedLabelCode: labelCode,
            }),
      });
    } finally {
      if (alive.current) setPending(false);
    }
  };

  const feedbackFor = (value: ScanFeedback | null): ScanFeedback | null =>
    value && value.message ? value : null;

  return {
    lpn,
    labelLocked,
    pending,
    lpnFeedback: feedbackFor(lpnFeedback),
    labelFeedback: feedbackFor(labelFeedback),
    onScanLpn,
    onScanLabel,
    rescan: reset,
    hasCarton: !!carton,
    cartonHasLabel: !!carton && hasLabel(carton),
  };
}
