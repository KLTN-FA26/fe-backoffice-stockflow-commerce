"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { UI_LABELS } from "@/constants";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { usePrintShippingLabels } from "@/features/fulfillment/carton-check-mutations";
import { PrintPreviewDialog } from "@/components/shared/PrintPreviewDialog";

const L = UI_LABELS.cartonCheck.labels;

/**
 * Nhãn giao hàng dạng PDF (docs 08 §4.3 bước 6): xem trước ngay trong hộp thoại, In (hộp thoại in của trình duyệt)
 * hoặc Tải xuống; mỗi thùng một trang 100 × 150 mm. `lpns` bỏ trống = mọi thùng đã dán nhãn chưa vào shipment. Mở sau
 * khi dán nhãn / in lại thì `autoGenerate` tạo file luôn. In nhãn không đổi gì ở BE.
 */
export function ShippingLabelsDialog({
  taskId,
  lpns,
  autoGenerate,
  onClose,
}: {
  taskId: string;
  lpns: readonly string[] | undefined;
  autoGenerate: boolean;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{ url: string; fileName: string } | null>(null);
  const started = useRef(false);
  const { mutate, isPending } = usePrintShippingLabels();

  // Một blob URL cho mỗi file; thu hồi khi tạo lại hoặc đóng
  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf.url) : undefined), [pdf]);

  const generate = useCallback(() => {
    setError(null);
    mutate(
      { taskId, lpns },
      {
        onSuccess: ({ blob, fileName }) => setPdf({ url: URL.createObjectURL(blob), fileName }),
        onError: (failure) => setError(cartonCheckErrorMessage(failure, { context: "print" })),
      },
    );
  }, [mutate, taskId, lpns]);

  // Mở sau khi dán nhãn / in lại: tạo file đúng một lần
  useEffect(() => {
    if (!autoGenerate || started.current) return;
    started.current = true;
    generate();
  }, [autoGenerate, generate]);

  return (
    <PrintPreviewDialog
      labels={L}
      description={lpns && lpns.length > 0 ? L.descriptionLpns(lpns.join(", ")) : L.descriptionAll}
      summary={pdf ? L.stickHint : null}
      file={pdf}
      isPending={isPending}
      error={error}
      onGenerate={generate}
      onClose={onClose}
    />
  );
}
