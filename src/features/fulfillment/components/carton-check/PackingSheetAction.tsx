"use client";

import { Download, Printer } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { downloadBlob, openPendingTab } from "@/lib/files/open-blob";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { usePrintPackingSheet } from "@/features/fulfillment/carton-check-mutations";
import { ActionTrigger } from "@/components/shared/ObjectActions";

const L = UI_LABELS.cartonCheck.sheet;

/**
 * "In toàn bộ" (một mục trong nút ▾ ở góc phải trên của trạm, `CartonCheckHeaderActions`): phiếu CẢ PHIÊN kiểu phiếu lấy
 * hàng (anh chốt 02/12) — mỗi dòng một thùng, LPN bên trái | mã nhãn vận chuyển bên phải, mỗi mã có QR + Code 128. Nhãn
 * 100 × 150 từng thùng vẫn giữ. Bấm là tạo file và mở ở TAB MỚI (trang xem PDF của trình duyệt, anh chốt 05/12/2026). Lỗi:
 * đóng tab trống, báo một câu ngắn (`onError`), không toast.
 */
export function PackingSheetAction({
  taskId,
  label,
  onError,
  download = false,
  disabled = false,
  title,
}: {
  taskId: string;
  label?: string;
  /** Tải về máy thay vì mở tab mới. */
  download?: boolean;
  disabled?: boolean;
  /** Gợi ý khi di chuột (vd lý do nút tắt). */
  title?: string;
  onError?: (message: string | null) => void;
}) {
  const { mutate, isPending } = usePrintPackingSheet();
  return (
    <ActionTrigger
      icon={download ? Download : Printer}
      label={label ?? L.action}
      loading={isPending}
      disabled={disabled}
      title={title}
      onClick={() => {
        onError?.(null);
        const tab = download ? null : openPendingTab();
        mutate(taskId, {
          onSuccess: ({ blob, fileName }) =>
            tab ? tab.show(blob, fileName) : downloadBlob(blob, fileName),
          onError: (failure) => {
            tab?.close();
            onError?.(cartonCheckErrorMessage(failure, { context: "print" }));
          },
        });
      }}
    />
  );
}
