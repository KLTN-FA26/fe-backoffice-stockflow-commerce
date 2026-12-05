"use client";

import { downloadBlob, openPendingTab } from "@/lib/files/open-blob";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { usePrintCartonSet } from "@/features/fulfillment/carton-check-mutations";

/**
 * Tạo / in / tạo lại mẫu in (BE `POST /tasks/{id}/print-set`): mỗi lần bấm tạo MỘT file PDF (nhãn 100 × 150 mm từng thùng +
 * bảng "In toàn bộ") và mở ở TAB MỚI — trang xem PDF bình thường của trình duyệt, không hộp xem trước trong trang, không tự
 * gọi lệnh in (anh chốt 05/12/2026). BE ghi một lần in (ai, lúc nào — "Lịch sử in") khi tạo file. In lại giữ nguyên phiên
 * bản nhãn, không huỷ nhãn nào. Lỗi: đóng tab trống, báo một câu ngắn (`onError`), không toast.
 */
export function usePrintSetTab(taskId: string, onError: (message: string | null) => void) {
  const printSet = usePrintCartonSet();
  return {
    print: () => {
      onError(null);
      const tab = openPendingTab();
      printSet.mutate(taskId, {
        onSuccess: ({ blob, fileName }) => tab.show(blob, fileName),
        onError: (failure) => {
          tab.close();
          onError(cartonCheckErrorMessage(failure, { context: "print" }));
        },
      });
    },
    /** "Tải PDF mẫu in": cùng file, tải về máy với đúng tên (BE vẫn ghi một lần in). */
    download: () => {
      onError(null);
      printSet.mutate(taskId, {
        onSuccess: ({ blob, fileName }) => downloadBlob(blob, fileName),
        onError: (failure) => onError(cartonCheckErrorMessage(failure, { context: "print" })),
      });
    },
    isPending: printSet.isPending,
  };
}
