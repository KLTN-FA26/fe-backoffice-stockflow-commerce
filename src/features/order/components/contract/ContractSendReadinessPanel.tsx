"use client";

import { CONTRACT_DRAFTING_LABELS } from "@/constants/labels-contract-drafting";
import { Notice } from "@/components/shared/Notice";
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
  onPick,
}: {
  readiness: ContractSendReadiness | undefined;
  pending: boolean;
  failed: boolean;
  /** Bấm một lý do gắn ô: `field` là đường dẫn của BE (`deliverySchedule[1].windowStart`). */
  onPick: (field: string) => void;
}) {
  if (failed) return <Notice tone="info">{R.error}</Notice>;
  if (pending || !readiness)
    return (
      <p className="text-ink-tertiary text-xs" aria-live="polite">
        {R.loading}
      </p>
    );
  if (readiness.ready)
    return (
      <div id={SEND_READINESS_ID}>
        <Notice tone="positive">{R.ready}</Notice>
      </div>
    );
  return (
    <section id={SEND_READINESS_ID} aria-labelledby={`${SEND_READINESS_ID}-title`}>
      <Notice tone="warning">
        <div className="space-y-1">
          <p id={`${SEND_READINESS_ID}-title`} className="font-medium">
            {R.title} ({R.count(Math.max(readiness.reasons.length, 1))})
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
        </div>
      </Notice>
    </section>
  );
}
