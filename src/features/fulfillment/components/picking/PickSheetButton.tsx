"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";

import { PICK_SHEET_LABELS as L } from "@/constants";
import { pickSheetErrorMessage } from "@/features/fulfillment/errors";
import { usePrintPickSheet } from "@/features/fulfillment/mutations";

import { PrintPreviewDialog } from "@/components/shared/PrintPreviewDialog";

/**
 * Nút "In phiếu lấy hàng" ở đầu trang nhiệm vụ (BE `pick-sheet`, mẫu SF-KHO-04): giấy cho người lấy hàng cầm theo — mỗi ô
 * kệ, mỗi thùng có QR + Code 128. Bấm là tạo file luôn; xong thì bản in mở toàn màn hình (In / Tải xuống / Tạo lại).
 * Ai đọc được nhiệm vụ đều thấy nút; BE chỉ cho người được gán / quản lý kho (403 → câu tiếng Việt trong hộp).
 */
export function PickSheetButton({ taskId }: { taskId: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{ url: string; fileName: string } | null>(null);
  const { mutate, isPending } = usePrintPickSheet();

  // Một blob URL cho mỗi file; thu hồi khi tạo lại hoặc đóng
  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf.url) : undefined), [pdf]);

  const generate = () => {
    setError(null);
    mutate(taskId, {
      onSuccess: ({ blob, fileName }) => setPdf({ url: URL.createObjectURL(blob), fileName }),
      onError: (failure) => setError(pickSheetErrorMessage(failure)),
    });
  };

  return (
    <>
      {/* Nút đặc, cao 40px — giấy người lấy hàng cầm theo, phải thấy ngay ở đầu trang */}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          generate();
        }}
        className="bg-brand text-ink-inverse hover:bg-brand-hover focus-visible:ring-brand/30 inline-flex h-(--action-h) items-center gap-1.5 rounded-(--action-radius) px-(--action-px) text-[0.8125rem] font-medium shadow-(--control-shadow) outline-none focus-visible:ring-2"
      >
        <Printer className="size-4" /> {L.action}
      </button>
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
