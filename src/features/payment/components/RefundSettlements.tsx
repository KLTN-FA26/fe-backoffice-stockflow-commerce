"use client";

import Link from "next/link";

import { ADMIN_ROUTES, FEE_BEARER_LABELS } from "@/constants";
import { PAYMENT_LABELS, SETTLEMENT_KIND_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { SHIPMENT_PERMISSIONS } from "@/constants/permissions";
import { useCan } from "@/lib/auth/components/Can";
import { formatDateTime } from "@/lib/format/date";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";

import { MoneyFact } from "./primitives";

import type { ReactNode } from "react";
import type { OrderRefund } from "../types";

const L = PAYMENT_LABELS.refunds;
const LINK = "text-accent-text font-medium hover:underline";

type Settlement = NonNullable<OrderRefund["settlements"]>[number];

/**
 * D50: phí của lần tính do công ty chịu — BE #515 `feeBearer = COMPANY`, hoặc `feeBorneByCompany > 0` khi BE chưa nêu bên
 * chịu. Khi đó tỷ lệ phí thuộc phần công ty chịu, không đứng cạnh khoản 0 khách bị tính.
 */
function companyBears(s: Settlement): boolean {
  return s.feeBearer === "COMPANY" || (s.feeBorneByCompany ?? 0) > 0;
}

function FeeItemLink({ id }: { id: string }) {
  return (
    <Link href={PAYMENT_ROUTES.installments.detail(id)} className={`${LINK} ml-3`}>
      {L.feeItem}
    </Link>
  );
}

/** What a figure means when its name does not say it, on a line of its own under the figure. */
function Hint({ children }: { children: ReactNode }) {
  return <p className="text-ink-tertiary text-xs font-normal">{children}</p>;
}

/**
 * One settlement, read as its sum: collected, less what was closed or taken off, leaves the surplus; less the fee kept, it is
 * what goes back. A figure of 0 that says nothing is left out; one that needs a sentence takes a row of its own at the end.
 */
function Settlement({ s, currency }: { s: Settlement; currency: string }) {
  const canOpenShipment = useCan(SHIPMENT_PERMISSIONS.read);
  const money = (amount: number) => <MoneyFact amount={amount} currency={currency} />;
  const percent = s.feePercent != null && (
    <span className="text-ink-tertiary font-normal"> ({s.feePercent}%)</span>
  );
  const carried = s.carriedToFee ?? 0;
  const borne = s.feeBorneByCompany ?? 0;
  return (
    <section
      aria-label={SETTLEMENT_KIND_LABELS[s.kind]}
      className="space-y-3 border-t border-(--table-line) pt-4 first:border-t-0 first:pt-0"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-[0.8125rem]">
        <h3 className="text-ink-primary font-semibold">{SETTLEMENT_KIND_LABELS[s.kind]}</h3>
        <span className="text-ink-tertiary">
          {L.settledAt}: {formatDateTime(s.settledAt)}
        </span>
      </div>
      <FactGrid>
        {s.shipmentId && canOpenShipment && (
          <Fact label={L.shipment}>
            <Link href={ADMIN_ROUTES.shipments.detail(s.shipmentId)} className={LINK}>
              {L.openShipment}
            </Link>
          </Fact>
        )}
        <Fact label={L.collected}>{money(s.collected)}</Fact>
        {s.closed > 0 && <Fact label={L.closed}>{money(s.closed)}</Fact>}
        {s.reduced > 0 && <Fact label={L.reduced}>{money(s.reduced)}</Fact>}
        <Fact label={L.surplus}>{money(s.surplus)}</Fact>
        <Fact label={L.fee}>
          {money(s.fee)}
          {!companyBears(s) && percent}
        </Fact>
        {(s.fee > 0 || s.feeCovered > 0) && <Fact label={L.feeCovered}>{money(s.feeCovered)}</Fact>}
        <Fact label={L.refundable}>{money(s.refundable)}</Fact>
        {s.feeOwed > 0 && (
          <Fact label={L.feeOwed}>
            {money(s.feeOwed)}
            {s.feeItemId && <FeeItemLink id={s.feeItemId} />}
          </Fact>
        )}
        {s.feeReason && <Fact label={L.feeReason}>{s.feeReason}</Fact>}
        {s.feeDetail && (
          <Fact label={L.feeDetail} wide>
            {s.feeDetail}
          </Fact>
        )}
        {/* D46/D50, E-BO9: công ty chịu phí — khách bị tính 0, phần công ty chịu là chi phí công ty Kế toán xử lý.
            Phần đó bằng 0 (giữ % mà chưa thu gì, FB-4) thì không có ô. */}
        {borne > 0 && (
          <Fact label={FEE_BEARER_LABELS.borneByCompany} wide>
            {money(borne)}
            {percent}
            <Hint>{FEE_BEARER_LABELS.hints.COMPANY}</Hint>
          </Fact>
        )}
        {/* Audit r3 LM-3: phần phí của các đợt giao đóng cả lô chuyển sang khoản phí của lần đóng (nằm trong "Đã giảm") */}
        {carried > 0 && (
          <Fact label={L.carriedToFee} wide>
            {money(carried)}
            {s.feeItemId && s.feeOwed <= 0 && <FeeItemLink id={s.feeItemId} />}
            <Hint>{L.carriedToFeeHint}</Hint>
          </Fact>
        )}
      </FactGrid>
    </section>
  );
}

/**
 * Các lần tính hoàn của đơn (huỷ đơn / đóng phần còn lại / trả hàng / lô bên vận chuyển hoàn về — docs 15 §4.5, §4.6; WF-05 F-9):
 * lần tính SHIPMENT_RETURNED nêu lô giao (`shipmentId`, mở được khi có quyền xem lô).
 */
export function RefundSettlements({ refund }: { refund: OrderRefund }) {
  return (
    <div className="space-y-4">
      {(refund.settlements ?? []).map((s) => (
        <Settlement key={s.settlementId} s={s} currency={refund.currency} />
      ))}
    </div>
  );
}
