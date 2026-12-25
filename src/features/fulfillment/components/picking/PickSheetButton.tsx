"use client";

import { useState } from "react";
import { Download, FileText } from "lucide-react";

import { PICK_SHEET_LABELS as L } from "@/constants";
import { saveFile } from "@/lib/api/file-download";
import { openFile } from "@/lib/files/open-blob";
import { pickSheetErrorMessage } from "@/features/fulfillment/errors";
import { usePrintPickSheet } from "@/features/fulfillment/mutations";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";

/**
 * Nút "Xem PDF phiếu lấy hàng" ở đầu trang nhiệm vụ (BE `pick-sheet`, mẫu SF-KHO-04): giấy cho người lấy hàng cầm theo — mỗi ô
 * kệ, mỗi thùng có QR + Code 128. Bấm là tạo file rồi mở ở tab mới (trình xem PDF của trình duyệt, không tự bật hộp in);
 * "Tải PDF phiếu lấy hàng" trong "▾" lưu file về máy. Ai đọc được nhiệm vụ đều thấy nút; BE chỉ cho người được gán / quản lý
 * kho (403 → câu tiếng Việt ngay dưới nút).
 */
export function PickSheetButton({ taskId }: { taskId: string }) {
  const [error, setError] = useState<string | null>(null);
  const { mutate, isPending } = usePrintPickSheet();

  const fetchSheet = (onSuccess: typeof openFile) => {
    setError(null);
    mutate(taskId, { onSuccess, onError: (failure) => setError(pickSheetErrorMessage(failure)) });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      {/* Giấy cầm theo: việc phụ của trang, nút chính là việc lấy hàng / trạm kiểm thùng */}
      <SplitActions
        quiet
        primary={
          <ActionTrigger
            icon={FileText}
            label={L.action}
            loading={isPending}
            onClick={() => fetchSheet(openFile)}
          />
        }
        menuLabel={L.moreActions}
        hasMenu
      >
        <ActionTrigger
          icon={Download}
          label={L.download}
          loading={isPending}
          onClick={() => fetchSheet(saveFile)}
        />
      </SplitActions>
      {error && (
        <p role="alert" className="text-danger text-[0.8125rem]">
          {error}
        </p>
      )}
    </div>
  );
}
