"use client";

import { useState } from "react";

import {
  BUSINESS_DOCUMENT_LABELS,
  BUSINESS_DOCUMENTS,
} from "@/constants/labels-business-documents";

import {
  businessDocumentErrorMessage,
  downloadBusinessDocument,
} from "@/lib/api/business-documents";
import { saveFile } from "@/lib/api/file-download";
import { useCan } from "@/lib/auth/components/Can";

import type { BusinessDocumentKind } from "@/constants/labels-business-documents";

/**
 * Tải một giấy tờ nghiệp vụ (PDF do BE vẽ): chỉ vai có quyền của endpoint (`allowed`, UI-only — BE kiểm lại), lưu file theo
 * tên BE đặt trong `Content-Disposition`, lỗi 403 / 404 / mã riêng thành câu tiếng Việt (`error`). `path` null = chưa đủ dữ
 * kiện (vd chưa chọn kỳ). Dáng nút do nơi dùng: `DocumentDownloadButton`, hay một mục trong nút mũi tên.
 */
export function useDocumentDownload(kind: BusinessDocumentKind, path: string | null) {
  const spec = BUSINESS_DOCUMENTS[kind];
  const allowed = useCan(spec.permission);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    if (!path) return;
    setBusy(true);
    setError(null);
    try {
      saveFile(await downloadBusinessDocument(kind, path));
    } catch (failure) {
      setError(
        `${BUSINESS_DOCUMENT_LABELS.failedTitle(spec.noun)}: ${businessDocumentErrorMessage(kind, failure)}`,
      );
    } finally {
      setBusy(false);
    }
  };

  return { allowed, label: spec.label, busy, error, run };
}
