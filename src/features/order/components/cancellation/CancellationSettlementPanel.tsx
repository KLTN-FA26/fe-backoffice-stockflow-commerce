"use client";

import {
  CANCELLATION_REQUEST_LABELS,
  FEE_BEARER_LABELS,
  PAYMENT_REFUND_PERMISSIONS,
} from "@/constants";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { formatMoney } from "@/lib/format";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";

import { useOrderRefund } from "../../queries";

import type { OrderRefundDto, OrderSettlement } from "../../cancellation-request-schemas";

const L = CANCELLATION_REQUEST_LABELS.settlement;

/** BE `OrderSettlement.Kind.ORDER_CANCELLED` — tất toán của lần huỷ đơn (khác đóng phần còn lại / trả hàng). */
const CANCELLED_KIND = "ORDER_CANCELLED";

/** Tất toán của lần huỷ gần nhất (BE trả theo thứ tự thời gian) — `undefined` khi chưa có. Pure — export để test. */
export function cancellationSettlementOf(refund: OrderRefundDto): OrderSettlement | undefined {
  return [...(refund.settlements ?? [])].reverse().find((s) => s.kind === CANCELLED_KIND);
}

/**
 * The amounts of one settlement: always what was collected and what goes back, the fee and its parts only where there is a
 * fee. "Phí đã trừ" repeats the fee itself unless a part of it is still owed.
 */
function SettlementFacts({
  settlement,
  orderId,
  currency,
  feeExplained,
}: {
  settlement: OrderSettlement;
  orderId: string;
  currency: string;
  feeExplained: boolean;
}) {
  const money = (amount: number) => formatMoney(amount, currency);
  const fee = settlement.fee ?? 0;
  const feeOwed = settlement.feeOwed ?? 0;
  const refundable = settlement.refundable ?? 0;
  const borneByCompany = settlement.feeBorneByCompany ?? 0;
  const percent = settlement.feePercent;
  return (
    <>
      <FactGrid columns={4}>
        <Fact label={L.collected}>{money(settlement.collected)}</Fact>
        {fee > 0 && (
          <Fact label={percent ? `${L.fee} ${L.feePercent(String(percent))}` : L.fee}>
            {money(fee)}
          </Fact>
        )}
        {feeOwed > 0 && <Fact label={L.feeCovered}>{money(settlement.feeCovered ?? 0)}</Fact>}
        <Fact label={L.refundable} strong>
          {refundable > 0 ? (
            <PermittedLink
              permission={PAYMENT_REFUND_PERMISSIONS.viewPage}
              href={PAYMENT_ROUTES.refunds.ofOrder(orderId)}
              className="text-accent-text hover:underline"
            >
              {money(refundable)}
            </PermittedLink>
          ) : (
            money(refundable)
          )}
        </Fact>
        {feeOwed > 0 && (
          <Fact label={L.feeOwed} strong>
            {money(feeOwed)}
          </Fact>
        )}
        {borneByCompany > 0 && (
          <Fact label={FEE_BEARER_LABELS.borneByCompany}>{money(borneByCompany)}</Fact>
        )}
        {!feeExplained && settlement.feeReason && (
          <Fact label={L.feeReason}>{settlement.feeReason}</Fact>
        )}
        {!feeExplained && settlement.feeDetail && (
          <Fact label={L.feeDetail} wide>
            {settlement.feeDetail}
          </Fact>
        )}
      </FactGrid>
      {(refundable > 0 || feeOwed > 0) && (
        <p className="text-ink-tertiary text-xs">
          {[refundable > 0 && L.refundNote, feeOwed > 0 && L.feeOwedNote].filter(Boolean).join(" ")}
        </p>
      )}
    </>
  );
}

/**
 * Kết quả tất toán tiền sau khi duyệt huỷ — số BE tính (docs 15 §4.5–4.6, 17 §4.8 bước 30): tiền đã thu trả phí trước,
 * phần thừa là tiền phải hoàn, phần phí thiếu thành khoản phí huỷ. FE không tự tính lại. Chỉ gọi khi `enabled` (đơn đã
 * huỷ + `payment-refunds:READ`); lỗi tải không chặn màn đơn, chỉ báo ở panel.
 */
export function CancellationSettlementPanel({
  orderId,
  currency,
  enabled,
  feeExplained = false,
}: {
  orderId: string;
  currency: string;
  enabled: boolean;
  /** The order's cancellation block above already gives the reason and the terms of the fee. */
  feeExplained?: boolean;
}) {
  const query = useOrderRefund(orderId, { enabled });
  if (!enabled) return null;
  const settlement = query.data ? cancellationSettlementOf(query.data) : undefined;
  return (
    <div className="mt-4 space-y-3 border-t border-(--table-line) pt-4">
      <h3 className="text-ink-secondary text-xs font-semibold">{L.title}</h3>
      {query.isPending ? (
        <p className="text-ink-tertiary text-xs">{L.loading}</p>
      ) : query.isError ? (
        <p className="text-ink-tertiary text-xs">{L.failed}</p>
      ) : !settlement ? (
        <p className="text-ink-tertiary text-xs">{L.none}</p>
      ) : (
        <SettlementFacts
          settlement={settlement}
          orderId={orderId}
          currency={currency}
          feeExplained={feeExplained}
        />
      )}
    </div>
  );
}
