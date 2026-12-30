"use client";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { Notice } from "@/components/shared/Notice";
import { StatusTag } from "@/components/shared/StatusTag";
import { Button } from "@/components/ui/button";

import { readinessReasonText } from "../../sales-contract-readiness";

import type { ContractSendReadiness } from "../../sales-contract-readiness";

const R = CONTRACT_DRAFTING_LABELS.readiness;

/** id của ô — nút Gửi trỏ `aria-describedby` tới đây khi bị khoá. */
export const SEND_READINESS_ID = "contract-send-readiness";

/**
 * Ô "Còn thiếu để gửi" ở đầu khối Hợp đồng (kế hoạch 2 bước 3): từng lý do của BE (`GET …/send-readiness`); lý do gắn một
 * ô thì bấm được — mở form và đặt con trỏ vào ô đó ("khách đang xin gộp hàng" đã có link ở thông báo báo giá bổ sung ngay
 * trên). API lỗi → chỉ nói chưa kiểm được, nút Gửi vẫn bấm được (BE kiểm lần cuối lúc gửi).
 */
export function ContractSendReadinessPanel({
  readiness,
  pending,
  failed,
  unsaved = false,
  prefilled = false,
  waitsForAccounting = false,
  onPick,
}: {
  readiness: ContractSendReadiness | undefined;
  pending: boolean;
  failed: boolean;
  /**
   * Form soạn đang mở còn thay đổi chưa lưu. BE kiểm bản ĐÃ LƯU, nên "Đủ điều kiện gửi" (xanh) không được trông như phán
   * quyết về các ô đang sửa: thay bằng "Chưa lưu" trung tính; danh sách còn thiếu vẫn hiện (mỗi dòng đưa tới ô), kèm thẻ.
   */
  unsaved?: boolean;
  /**
   * The open form still is the one the contract was drawn up with: the BE filled in every part. Said once here, with what
   * the contract still needs, instead of a tag on each part whose meaning one had to guess.
   */
  prefilled?: boolean;
  /**
   * The notice above says that sending waits for accounting (15 BR-11). The BE still answers "ready", since nothing blocks
   * the button; a green "Đủ điều kiện gửi" beside that notice would deny it, so it is not drawn.
   */
  waitsForAccounting?: boolean;
  /** Bấm một lý do gắn ô: `field` là đường dẫn của BE (`deliverySchedule[1].windowStart`). */
  onPick: (field: string) => void;
}) {
  const withReview = (state: string) => (prefilled ? `${state}. ${R.prefilled}` : state);
  if (failed) return <Notice tone="info">{withReview(R.error)}</Notice>;
  if (pending || !readiness)
    return (
      <p className="text-ink-tertiary text-xs" aria-live="polite">
        {R.loading}
      </p>
    );
  if (readiness.ready && unsaved)
    return (
      <div id={SEND_READINESS_ID}>
        <Notice tone="info">{withReview(R.unsaved)}</Notice>
      </div>
    );
  if (readiness.ready && waitsForAccounting)
    return prefilled ? <Notice tone="info">{R.prefilled}</Notice> : null;
  if (readiness.ready)
    return (
      <div id={SEND_READINESS_ID}>
        <Notice tone="positive">{withReview(R.ready)}</Notice>
      </div>
    );
  return (
    <section id={SEND_READINESS_ID} aria-labelledby={`${SEND_READINESS_ID}-title`}>
      <Notice tone="warning">
        <div className="space-y-1">
          <p id={`${SEND_READINESS_ID}-title`} className="font-medium">
            {R.title} ({R.count(Math.max(readiness.reasons.length, 1))})
            {unsaved && (
              <StatusTag tone="neutral" className="ml-2">
                {R.unsaved}
              </StatusTag>
            )}
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            {readiness.reasons.map((reason, index) => (
              <li key={`${reason.code}-${reason.field ?? ""}-${index}`}>
                {reason.field ? (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="text-accent-text h-auto p-0 text-left whitespace-normal"
                    title={R.goTo}
                    onClick={() => reason.field && onPick(reason.field)}
                  >
                    {readinessReasonText(reason)}
                  </Button>
                ) : (
                  <span>{readinessReasonText(reason)}</span>
                )}
              </li>
            ))}
          </ul>
          {prefilled && <p>{R.prefilled}</p>}
        </div>
      </Notice>
    </section>
  );
}
