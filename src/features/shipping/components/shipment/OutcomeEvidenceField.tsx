"use client";

import { useId } from "react";
import { CheckCircle2, LoaderCircle, TriangleAlert, X } from "lucide-react";

import {
  OUTCOME_EVIDENCE_LABELS as L,
  OUTCOME_EVIDENCE_LIMITS,
} from "@/constants/labels-shipping-evidence";
import { Button } from "@/components/ui/button";

import { isImageContentType } from "../../attached-files";
import { useObjectUrl } from "../../useObjectUrl";
import { ImageThumb } from "../files/ImageThumb";
import { UploadBox } from "../files/UploadBox";
import { FieldError } from "../primitives";

import type { EvidenceItem, OutcomeEvidence } from "@/features/shipping/useOutcomeEvidence";

const MAX = OUTCOME_EVIDENCE_LIMITS.max;

/**
 * Ô bằng chứng bắt buộc của kết quả giao (✅ chốt lại 04/12/2026, docs 09 §4.3 bước 2 và 5): 1–5 file PDF hoặc ảnh, mỗi
 * file tải lên kho ngay khi chọn; danh sách có tiến độ, lỗi và nút xoá. Hộp thoại khoá nút xác nhận tới khi `ready`.
 */
export function OutcomeEvidenceField({
  evidence,
  correction,
  label,
  hint,
  required = true,
  error,
}: {
  evidence: OutcomeEvidence;
  /** Ô của hộp thoại sửa kết quả (nhãn + gợi ý khác ô ghi nhận đã giao). */
  correction?: boolean;
  /** Nhãn / gợi ý riêng (ô file của nhập thay kết quả giao — POD, ảnh thất bại, ảnh thùng, ảnh sự cố). */
  label?: string;
  hint?: string;
  required?: boolean;
  error?: string | null;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2">
      <p id={titleId} className="text-ink-secondary text-xs font-medium">
        {label ?? (correction ? L.correctionLabel : L.deliveredLabel)}
        {required && (
          <>
            {" "}
            <span className="text-danger" aria-hidden="true">
              *
            </span>
            <span className="sr-only">({L.required})</span>
          </>
        )}
      </p>
      {evidence.full ? (
        <p className="text-ink-tertiary text-xs">{L.limitReached(MAX)}</p>
      ) : (
        <UploadBox kind="pod" busy={false} onFile={evidence.add} showPreview={false} />
      )}
      <p className="text-ink-tertiary text-xs">
        {L.hint(MAX)} {hint ?? (correction ? L.correctionHint : L.deliveredHint)}
      </p>
      {evidence.items.length > 0 && (
        <ul className="divide-border-default border-border-default divide-y rounded-[var(--r-sm)] border">
          {evidence.items.map((item) => (
            <EvidenceRow key={item.key} item={item} onRemove={() => evidence.remove(item.key)} />
          ))}
        </ul>
      )}
      <FieldError>{error ?? undefined}</FieldError>
    </section>
  );
}

function EvidenceRow({ item, onRemove }: { item: EvidenceItem; onRemove: () => void }) {
  const status = item.error
    ? { icon: <TriangleAlert className="text-danger size-3.5" aria-hidden />, text: item.error }
    : item.uploadId
      ? { icon: <CheckCircle2 className="text-positive size-3.5" aria-hidden />, text: L.uploaded }
      : {
          icon: <LoaderCircle className="text-ink-tertiary size-3.5 animate-spin" aria-hidden />,
          text: item.percent > 0 ? L.uploading(item.percent) : L.preparing,
        };
  const previewUrl = useObjectUrl(isImageContentType(item.file.type) ? item.file : null);
  return (
    <li className="flex min-w-0 items-center gap-2 px-3 py-2 text-[0.8125rem]">
      {previewUrl && <ImageThumb src={previewUrl} />}
      {status.icon}
      <div className="min-w-0 flex-1">
        <p className="text-ink-primary truncate">{item.fileName}</p>
        <p
          className={item.error ? "text-danger text-xs" : "text-ink-tertiary text-xs"}
          aria-live="polite"
        >
          {status.text}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onRemove}
        aria-label={L.remove(item.fileName)}
      >
        <X className="size-4" aria-hidden />
      </Button>
    </li>
  );
}
