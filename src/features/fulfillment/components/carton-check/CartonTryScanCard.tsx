"use client";

import { useState } from "react";

import { CARTON_CHECK_LIMITS, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";
import { primeScanAudio, useScanTone } from "@/hooks/use-scan-tone";
import { scanCodeInputSchema } from "@/features/fulfillment/carton-check-input-schemas";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { useScanPreview } from "@/features/fulfillment/carton-check-mutations";
import { ScanInput } from "@/components/backoffice/ScanInput";
import { Section } from "../primitives";
import { scanPreviewLine } from "./scan-preview-text";

import type { ScanFeedback } from "@/components/backoffice/ScanInput";
import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const S = UI_LABELS.cartonCheck.tryScan;

/**
 * "Thử quét" (BE-1, SPEC 04/12 §6.1): ô quét / nhập mã, kết quả là MỘT dòng ngắn dưới ô — mã là LPN, nhãn hay lạ, thùng
 * nào, đơn nào, có thuộc phiên này không. Chỉ đọc: BE không ghi gì (không đổi thùng, không khoá, không audit), nên quét
 * bao nhiêu lần cũng không đổi phiên và không có nút xác nhận gì ngoài "Thử". Lỗi (mạng, mã quá dài) hiện một câu ngắn ngay
 * dưới ô, không toast.
 */
export function CartonTryScanCard({ session }: { session: CartonCheckSession }) {
  const preview = useScanPreview();
  const playTone = useScanTone();
  // Khác màn quét thật: dòng kết quả ở LẠI tới lần thử kế (người thử cần đọc), không tự tắt sau 1,5 giây
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const show = (next: Omit<ScanFeedback, "seq">) => {
    setFeedback((prev) => ({ ...next, seq: (prev?.seq ?? 0) + 1 }));
    playTone(next.tone);
  };

  const onScan = (raw: string) => {
    primeScanAudio();
    const parsed = scanCodeInputSchema.safeParse(raw);
    if (!parsed.success) {
      show({ tone: "danger", message: parsed.error.issues[0]?.message ?? S.label });
      return;
    }
    preview.mutate(
      { taskId: session.taskId, code: parsed.data },
      {
        onSuccess: (result) => show(scanPreviewLine(result)),
        onError: (error) =>
          show({
            tone: "danger",
            // Mạng / máy chủ chưa thông: thử lại là đủ (không ghi gì nên không sợ trùng)
            message:
              !(error instanceof ApiError) || error.status === 0 || error.status >= 500
                ? S.notSent
                : cartonCheckErrorMessage(error, { starterName: session.startedByName }),
          }),
      },
    );
  };

  return (
    <Section title={S.title}>
      <ScanInput
        id="carton-try-scan"
        label={S.label}
        placeholder={S.placeholder}
        hint={S.hint}
        maxLength={CARTON_CHECK_LIMITS.scanCodeMax}
        submitLabel={S.confirm}
        quietSubmit
        pending={preview.isPending}
        onScan={onScan}
        feedback={feedback}
      />
    </Section>
  );
}
