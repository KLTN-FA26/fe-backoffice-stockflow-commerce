"use client";

import { useEffect, useState } from "react";

import { CARTON_PRINT_LABELS as P } from "@/constants";
import { usePrintCartonLabels } from "@/features/receipt/carton-mutations";
import { receiptErrorMessage } from "@/features/receipt/errors";
import { LabelFormatPicker } from "@/components/backoffice/LabelFormatPicker";
import { PrintPreviewDialog } from "@/components/shared/PrintPreviewDialog";

import type { CartonLabelFormat } from "@/constants";
import type { PrintCartonLabelsInput } from "@/features/receipt/carton-api";

/** Thùng cần in: mọi thùng còn hiệu lực của một dòng, hoặc in lại theo LPN. */
export type PrintTarget = { receiptLineId: string; count: number } | { lpns: readonly string[] };

/**
 * In nhãn thùng (issue #104): chọn khổ → BE trả PDF → xem trước ngay trong dialog, In (hộp thoại in của trình duyệt)
 * hoặc Tải xuống. Mở từ panel thùng (drawer) nên nằm lớp `--z-dialog-on-drawer`.
 */
export function PrintLabelsDialog({
  target,
  onClose,
  description,
}: {
  target: PrintTarget;
  onClose: () => void;
  /** Mô tả thay cho câu mặc định (vd in cả phiếu — không liệt kê hết LPN). */
  description?: string;
}) {
  const [format, setFormat] = useState<CartonLabelFormat>("THERMAL_ROLL");
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{ url: string; fileName: string } | null>(null);
  const print = usePrintCartonLabels();

  // Một blob URL cho mỗi file; thu hồi khi tạo lại hoặc đóng
  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf.url) : undefined), [pdf]);

  const request: PrintCartonLabelsInput =
    "receiptLineId" in target
      ? { receiptLineId: target.receiptLineId, format }
      : { lpns: target.lpns, format };
  const generate = () => {
    setError(null);
    print.mutate(request, {
      onSuccess: ({ blob, fileName }) => setPdf({ url: URL.createObjectURL(blob), fileName }),
      onError: (failure) => setError(receiptErrorMessage(failure)),
    });
  };

  return (
    <PrintPreviewDialog
      labels={P}
      description={
        description ??
        ("receiptLineId" in target
          ? P.lineDescription(target.count)
          : P.reprintDescription(target.lpns.join(", ")))
      }
      options={
        <LabelFormatPicker
          legend={P.format}
          name="carton-label-format"
          value={format}
          onChange={(next) => {
            setFormat(next);
            // Khổ khác → file cũ không còn đúng
            setPdf(null);
          }}
          disabled={print.isPending}
        />
      }
      file={pdf}
      isPending={print.isPending}
      error={error}
      onGenerate={generate}
      onClose={onClose}
    />
  );
}
