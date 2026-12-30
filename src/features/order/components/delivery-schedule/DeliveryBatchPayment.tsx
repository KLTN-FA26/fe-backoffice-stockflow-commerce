import { DELIVERY_BATCH_PAYMENT_LABELS as L } from "@/constants/labels-order";
import { INSTALLMENT_MILESTONE_LABELS } from "@/constants/labels-payment";
import { formatMoney } from "@/lib/format";
import { formatDate } from "@/lib/format/date";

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
  amount,
}: {
  installment: BlockingInstallment;
  /** What is still owed on it; left out when the line above already gives that very figure. */
  amount: string | null;
}) {
  return (
    <li className="text-ink-secondary text-xs tabular-nums">
      <span className="text-ink-primary font-medium">{L.seq(i.seq)}</span>{" "}
      <span className="text-ink-primary">{milestoneLabel(i.milestone)}</span>
      {" · "}
      <span>{i.dueDate ? L.due(formatDate(i.dueDate)) : L.noDue}</span>
      {amount && <span className="block">{L.outstanding(amount)}</span>}
    </li>
  );
}

const DOT = {
  positive: "bg-dot-positive",
  warning: "bg-dot-warning",
  danger: "bg-dot-danger",
} as const;

/** `ToneDot` on two lines when it has to: an amount in the label makes it wider than its column. */
function PaymentState({ tone, children }: { tone: keyof typeof DOT; children: ReactNode }) {
  return (
    <p className="text-ink-primary flex items-start gap-2 leading-5 font-medium">
      <span aria-hidden className={`mt-[0.3125rem] size-2.5 shrink-0 rounded-full ${DOT[tone]}`} />
      <span>{children}</span>
    </p>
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
  // One instalment owing the very figure of the red line does not give it again. Several always say theirs: money the
  // handover was granted for is owed beside that figure, not within it.
  const saidAbove =
    payment.blocksHandover &&
    installments.length === 1 &&
    installments[0]?.outstanding === payment.dueBeforeHandover;
  if (batch.deliveredAt) {
    content = (
      <PaymentState tone="positive">{L.delivered(formatDate(batch.deliveredAt))}</PaymentState>
    );
  } else if (payment.blocksHandover || (granted && installments.length > 0)) {
    content = (
      <div className="space-y-1">
        {payment.blocksHandover ? (
          <PaymentState tone="danger">
            {seesMoney
              ? L.blocking(formatMoney(payment.dueBeforeHandover, payment.currency))
              : L.blockingUnpaid}
          </PaymentState>
        ) : (
          <PaymentState tone="warning">{L.granted}</PaymentState>
        )}
        {installments.length > 0 && (
          <ul aria-label={L.installments} className="space-y-0.5 pl-4.5">
            {installments.map((installment) => (
              <BlockingInstallmentItem
                key={installment.installmentId}
                installment={installment}
                amount={saidAbove ? null : formatMoney(installment.outstanding, payment.currency)}
              />
            ))}
          </ul>
        )}
      </div>
    );
  } else if (batch.state === "CLOSED") {
    return null;
  } else {
    content = <PaymentState tone="positive">{L.eligible}</PaymentState>;
  }
  return (
    <div role="group" aria-label={L.title} className="text-[0.8125rem]">
      {content}
    </div>
  );
}
