"use client";

import { Download, FileText } from "lucide-react";

import { LOAD_PLAN_PRINT_LABELS } from "@/constants";
import { saveFile } from "@/lib/api/file-download";
import { openFile } from "@/lib/files/open-blob";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { useDownloadLoadingSheet } from "../../loading-sheet-mutations";

/**
 * PDF phiếu xếp hàng của một xe (docs 09 §4.2 bước 5): BE sinh file; "Xem PDF" mở ở tab mới, "Tải PDF" lưu về máy. Hai
 * thao tác trong nút split của xe (`ActionTrigger`); đang tạo thì khoá + vòng quay (chặn bấm đúp). Cùng mã quyền đọc kế hoạch
 * với chính trang này (`fulfillment-load-plans:READ`), nên không cần gate riêng; backend vẫn re-check.
 */
export function LoadingSheetPdfButton({ planId, seq }: { planId: string; seq: number }) {
  const { mutate, isPending } = useDownloadLoadingSheet();
  return (
    <>
      <ActionTrigger
        icon={FileText}
        label={isPending ? LOAD_PLAN_PRINT_LABELS.pdfBusy : LOAD_PLAN_PRINT_LABELS.pdfView}
        loading={isPending}
        onClick={() => mutate({ planId, seq }, { onSuccess: openFile })}
      />
      <ActionTrigger
        icon={Download}
        label={LOAD_PLAN_PRINT_LABELS.pdfButton}
        loading={isPending}
        onClick={() => mutate({ planId, seq }, { onSuccess: saveFile })}
      />
    </>
  );
}
