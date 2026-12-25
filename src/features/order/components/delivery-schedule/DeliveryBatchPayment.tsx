import { DELIVERY_BATCH_PAYMENT_LABELS as L } from "@/constants/labels-order";
import { INSTALLMENT_MILESTONE_LABELS } from "@/constants/labels-payment";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/format/date";
import { ToneDot } from "@/components/shared/column-helpers";

import type { ReactNode } from "react";
import type { BatchPayment, BlockingInstallment, DeliveryBatch } from "../../delivery-batch-api";

const isKnownMilestone = (code: string): code is keyof typeof INSTALLMENT_MILESTONE_LABELS =>
  Object.hasOwn(INSTALLMENT_MILESTONE_LABELS, code);

/** Nhãn mốc của đợt thanh toán; mã BE thêm sau mà FE chưa biết → "Không rõ" (không đoán). */
function milestoneLabel(milestone: string): string {
  return isKnownMilestone(milestone)
    ? INSTALLMENT_MILESTONE_LABELS[milestone]
    : INSTALLMENT_MILESTONE_LABELS.UNKNOWN;
}

function BlockingInstallmentItem({
  installment: i,
  currency,
}: {
  installment: BlockingInstallment;
  currency: string;
}) {
  return (
    <li className="text-ink-secondary flex flex-wrap gap-x-2 text-xs tabular-nums">
      <span className="text-ink-primary font-medium">{L.seq(i.seq)}</span>
      <span>{milestoneLabel(i.milestone)}</span>
      <span className="font-[family-name:var(--font-mono)]">
        {L.outstanding(formatMoney(i.outstanding, currency))}
      </span>
      <span>{i.dueDate ? L.due(formatDate(i.dueDate)) : L.noDue}</span>
    </li>
  );
}

/**
 * Cột "Thanh toán của đợt" của một đợt giao (HOP-DONG-API-2 §C6 BS1, E-BO7; docs 15 BR-08): đợt đã giao nêu ngày giao;
 * còn đợt trả khi ký / trước khi giao chưa trả → chấm đỏ "Đang chặn bàn giao: còn …" kèm các đợt đó (#, mốc, còn nợ,
 * hạn); không còn gì → "Đủ điều kiện bàn giao". Đợt đã đóng mà chưa giao thì không nói gì thêm (nhãn trạng thái "Đã
 * đóng" đã đủ, "đủ điều kiện bàn giao" sẽ sai nghĩa). Số liệu do BE tính (bằng `dueBeforeHandover`), FE không cộng lại.
 * Người không đọc được đợt thanh toán (`payment-installments:READ`) nhận `installments` null: chỉ thấy "chưa thu đủ",
 * không thấy số tiền.
 * K5 `payment.handoverGranted`: Sale đã cho giao trước — BE bỏ tiền trước giao của chính đợt khỏi `dueBeforeHandover`
 * nhưng tiền vẫn nợ. Còn tiền khi ký thì đợt vẫn chặn (chấm đỏ, số do BE tính); không còn gì khác thì chấm vàng "Cho giao
 * trước, chưa thu" kèm các đợt còn nợ, không phải "Đủ điều kiện bàn giao".
 */
export function DeliveryBatchPayment({
  batch,
  payment,
}: {
  batch: Pick<DeliveryBatch, "state" | "deliveredAt">;
  payment: BatchPayment;
}) {
  const granted = payment.handoverGranted === true;
  let content: ReactNode;
  const seesMoney = payment.installments != null;
  const installments = payment.installments ?? [];
  if (batch.deliveredAt) {
    content = <ToneDot tone="positive" label={L.delivered(formatDate(batch.deliveredAt))} />;
  } else if (payment.blocksHandover || (granted && installments.length > 0)) {
    content = (
      <div className="space-y-1">
        {payment.blocksHandover ? (
          <ToneDot
            tone="danger"
            label={
              seesMoney
                ? L.blocking(formatMoney(payment.dueBeforeHandover, payment.currency))
                : L.blockingUnpaid
            }
          />
        ) : (
          <ToneDot tone="warning" label={L.granted} />
        )}
        {installments.length > 0 && (
          <ul aria-label={L.installments} className="space-y-0.5 pl-4.5">
            {installments.map((installment) => (
              <BlockingInstallmentItem
                key={installment.installmentId}
                installment={installment}
                currency={payment.currency}
              />
            ))}
          </ul>
        )}
      </div>
    );
  } else if (batch.state === "CLOSED") {
    return null;
  } else {
    content = <ToneDot tone="positive" label={L.eligible} />;
  }
  return (
    <div role="group" aria-label={L.title} className="text-[0.8125rem]">
      <span className="text-ink-tertiary block text-xs">{L.title}</span>
      {content}
    </div>
  );
}
