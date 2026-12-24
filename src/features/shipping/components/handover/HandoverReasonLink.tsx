"use client";

import Link from "next/link";

import { UI_LABELS } from "@/constants";
import { PAYMENT_INSTALLMENT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { useCan } from "@/lib/auth/components/Can";

const B = UI_LABELS.shipping.waybill.blocked;

/**
 * Đường dẫn từ lý do chặn bàn giao tới màn xử lý nó (theo `reasonCode` của BE): chưa thu đợt trước khi giao → các đợt
 * thanh toán của đơn (cần `payment-installments:READ`, như màn đó). Thiếu quyền thì không hiện liên kết. Ngày bắt đầu
 * cửa sổ giao không phải điều kiện bàn giao (quyết định 02/12/2026 tối) nên không có liên kết nào cho nó. UI-only —
 * Backend phải re-check.
 */
export function HandoverReasonLink({
  orderId,
  reasonCode,
  load,
}: {
  orderId: string;
  reasonCode: string | null | undefined;
  /** Chuyến đang bàn giao: màn thanh toán nhớ nó để có nút "Quay lại chuyến" sau khi lập phiếu thu (S07-5). */
  load?: { loadId: string; code: string };
}) {
  const canCollect = useCan(PAYMENT_INSTALLMENT_PERMISSIONS.read);

  if (reasonCode === "ORDER_BALANCE_NOT_PAID" && canCollect) {
    return (
      <Link
        href={PAYMENT_ROUTES.installments.ofOrder(
          orderId,
          load && { loadId: load.loadId, loadCode: load.code },
        )}
        className="text-accent-text ml-1 font-medium hover:underline"
      >
        {B.linkCollectPayment}
      </Link>
    );
  }
  return null;
}
