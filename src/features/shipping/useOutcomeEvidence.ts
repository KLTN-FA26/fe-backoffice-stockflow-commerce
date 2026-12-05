"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { OUTCOME_EVIDENCE_LIMITS } from "@/constants/labels-shipping-evidence";
import { DirectUploadError } from "@/lib/api/direct-upload";

import { attachedFileProblem, attachedFileUploadError } from "./attached-files";
import { uploadOutcomeEvidence } from "./outcome-evidence-api";

import type { OutcomeEvidencePurpose } from "./outcome-evidence-api";

/** Một file trong ô bằng chứng: đang tải (kèm %), đã tải (có `uploadId`) hoặc lỗi (kèm câu tiếng Việt). */
export interface EvidenceItem {
  key: string;
  fileName: string;
  /** File ở máy — chỉ để vẽ ảnh xem trước. */
  file: File;
  percent: number;
  uploadId: string | null;
  error: string | null;
}

let sequence = 0;

/**
 * Bằng chứng của một lần ghi nhận / sửa kết quả giao (✅ chốt lại 04/12/2026): mỗi file chọn là tải lên kho ngay (xin
 * đường tải → PUT), giữ `uploadId` để gửi kèm lệnh. Đủ khi có 1–5 file đã tải xong và không còn file đang tải / lỗi.
 * Đóng hộp thoại thì huỷ mọi lượt tải dở. UI-only — BE kiểm lại số file, loại file và lưu cùng giao dịch với kết quả.
 */
export function useOutcomeEvidence(shipmentId: string, purpose: OutcomeEvidencePurpose) {
  const [items, setItems] = useState<EvidenceItem[]>([]);
  const controllers = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const running = controllers.current;
    return () => running.forEach((controller) => controller.abort());
  }, []);

  const patch = (key: string, next: Partial<EvidenceItem>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...next } : item)));

  const add = useCallback(
    (file: File) => {
      sequence += 1;
      const key = `evidence-${sequence}`;
      const problem = attachedFileProblem("pod", file);
      setItems((current) =>
        current.length >= OUTCOME_EVIDENCE_LIMITS.max
          ? current
          : [
              ...current,
              { key, fileName: file.name, file, percent: 0, uploadId: null, error: problem },
            ],
      );
      if (problem) return;
      const controller = new AbortController();
      controllers.current.set(key, controller);
      uploadOutcomeEvidence({
        shipmentId,
        purpose,
        file,
        signal: controller.signal,
        onProgress: ({ stage, percent }) =>
          patch(key, { percent: stage === "uploading" ? percent : 0 }),
      })
        .then((uploadId) => patch(key, { uploadId, percent: 100 }))
        .catch((failure: unknown) => {
          if (failure instanceof DirectUploadError && failure.kind === "aborted") return;
          patch(key, { error: attachedFileUploadError("pod", failure) });
        })
        .finally(() => controllers.current.delete(key));
    },
    [shipmentId, purpose],
  );

  const remove = useCallback((key: string) => {
    controllers.current.get(key)?.abort();
    controllers.current.delete(key);
    setItems((current) => current.filter((item) => item.key !== key));
  }, []);

  const uploadIds = items.flatMap((item) => (item.uploadId ? [item.uploadId] : []));
  const busy = items.some((item) => !item.uploadId && !item.error);
  const ready =
    !busy &&
    items.every((item) => item.uploadId) &&
    uploadIds.length >= OUTCOME_EVIDENCE_LIMITS.min &&
    uploadIds.length <= OUTCOME_EVIDENCE_LIMITS.max;
  const full = items.length >= OUTCOME_EVIDENCE_LIMITS.max;

  return { items, add, remove, uploadIds, busy, ready, full };
}

export type OutcomeEvidence = ReturnType<typeof useOutcomeEvidence>;
