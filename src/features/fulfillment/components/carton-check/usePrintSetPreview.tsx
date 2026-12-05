"use client";

import { useEffect, useState } from "react";

import { UI_LABELS } from "@/constants";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { usePrintCartonSet } from "@/features/fulfillment/carton-check-mutations";
import { PrintPreviewDialog } from "@/components/shared/PrintPreviewDialog";

const P = UI_LABELS.cartonCheck.printSet;

/**
 * Tạo / in / tạo lại mẫu in (BE `POST /tasks/{id}/print-set`): mỗi lần bấm là MỘT file PDF (nhãn 100 × 150 mm từng thùng +
 * bảng "In toàn bộ") mở trong hộp xem trước để In / Tải xuống, và BE ghi một lần in (ai, lúc nào — "Lịch sử in"). In lại
 * giữ nguyên phiên bản nhãn, không huỷ nhãn nào (anh chốt 05/12/2026). Lỗi hiện một câu ngắn trong hộp, không toast.
 */
export function usePrintSetPreview(taskId: string) {
  const printSet = usePrintCartonSet();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{ url: string; fileName: string } | null>(null);

  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf.url) : undefined), [pdf]);

  const generate = () => {
    setError(null);
    printSet.mutate(taskId, {
      onSuccess: ({ blob, fileName }) => setPdf({ url: URL.createObjectURL(blob), fileName }),
      onError: (failure) => setError(cartonCheckErrorMessage(failure, { context: "print" })),
    });
  };
  const close = () => {
    setOpen(false);
    setPdf(null);
    setError(null);
  };

  return {
    /** Mở hộp xem trước và tạo file ngay (một lần in được ghi). */
    print: () => {
      setOpen(true);
      generate();
    },
    isPending: printSet.isPending,
    dialog: open ? (
      <PrintPreviewDialog
        labels={P}
        description={P.description}
        file={pdf}
        isPending={printSet.isPending}
        error={error}
        onGenerate={generate}
        onClose={close}
      />
    ) : null,
  };
}
