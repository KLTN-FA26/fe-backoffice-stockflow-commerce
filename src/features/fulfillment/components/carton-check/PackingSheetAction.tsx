"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { usePrintPackingSheet } from "@/features/fulfillment/carton-check-mutations";
import { PrintPreviewDialog } from "@/components/shared/PrintPreviewDialog";
import { ActionTrigger } from "@/components/shared/ObjectActions";

const L = UI_LABELS.cartonCheck.sheet;

/**
 * "In toàn bộ" (một mục trong nút ▾ ở góc phải trên của trạm, `CartonCheckHeaderActions`): phiếu CẢ PHIÊN kiểu phiếu lấy hàng (anh chốt 02/12) — mỗi dòng một thùng, LPN bên trái | mã nhãn vận
 * chuyển bên phải, mỗi mã có QR + Code 128. Nhãn 100 × 150 từng thùng vẫn giữ. Bấm là tạo file luôn; xong thì bản in mở
 * trong hộp thoại (In / Tải xuống / Tạo lại). Lỗi hiện một câu ngắn trong hộp, không toast.
 */
export function PackingSheetAction({ taskId, label }: { taskId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{ url: string; fileName: string } | null>(null);
  const { mutate, isPending } = usePrintPackingSheet();

  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf.url) : undefined), [pdf]);

  const generate = () => {
    setError(null);
    mutate(taskId, {
      onSuccess: ({ blob, fileName }) => setPdf({ url: URL.createObjectURL(blob), fileName }),
      onError: (failure) => setError(cartonCheckErrorMessage(failure, { context: "print" })),
    });
  };

  return (
    <>
      <ActionTrigger
        icon={Printer}
        label={label ?? L.action}
        onClick={() => {
          setOpen(true);
          generate();
        }}
      />
      {open && (
        <PrintPreviewDialog
          labels={L}
          description={L.description}
          file={pdf}
          isPending={isPending}
          error={error}
          onGenerate={generate}
          onClose={() => {
            setOpen(false);
            setPdf(null);
            setError(null);
          }}
        />
      )}
    </>
  );
}
