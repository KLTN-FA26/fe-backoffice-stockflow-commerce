"use client";

import Link from "next/link";
import { Undo2 } from "lucide-react";

import { ADMIN_ROUTES, PUTAWAY_DETAIL_LABELS } from "@/constants";
import { RETURN_ROUTES } from "@/constants/returns";

import { DeliveryFailureCaseDot } from "@/components/backoffice/DeliveryFailureCaseDot";
import { DetailSection } from "@/components/shared/DetailSection";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";

import type { ReactNode } from "react";
import type { PutawayReturnOrigin } from "@/features/putaway/types";

const L = PUTAWAY_DETAIL_LABELS;
const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
const LINK = `text-accent-text hover:underline ${MONO}`;

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className={FACT_LABEL_CLASS}>{label}</dt>
      <dd className={`${FACT_VALUE_CLASS} mt-0.5`}>{children}</dd>
    </div>
  );
}

function Code({ href, text }: { href: string | null; text: string | null | undefined }) {
  if (!text) return <>—</>;
  return href ? (
    <Link href={href} className={LINK}>
      {text}
    </Link>
  ) : (
    <span className={MONO}>{text}</span>
  );
}

/**
 * WF-05 (docs 05 §4.4, 20 §4.4, 17 §4.15): thùng gỡ cách ly cất về cho đơn nào — phiếu nhập hàng hoàn của thùng, đơn,
 * shipment bên vận chuyển hoàn về hoặc yêu cầu trả hàng, ca giao thất bại. BE đọc từ sổ kho của chính thùng; không có thì ẩn.
 */
export function PutawayOriginSection({ origin }: { origin: PutawayReturnOrigin }) {
  return (
    <DetailSection title={L.origin} icon={Undo2}>
      <p className="text-ink-secondary mb-3 text-xs">{L.originHint}</p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 xl:grid-cols-4">
        <Item label={L.order}>
          <Code
            text={origin.orderNumber}
            href={origin.orderId ? ADMIN_ROUTES.orders.detail(origin.orderId) : null}
          />
        </Item>
        <Item label={L.returnReceipt}>
          <Code
            text={origin.returnReceiptNumber}
            href={RETURN_ROUTES.receipts.detail(origin.returnReceiptId)}
          />
        </Item>
        {origin.returnRequestId ? (
          <Item label={L.returnRequest}>
            <Code text={origin.rmaNumber} href={RETURN_ROUTES.detail(origin.returnRequestId)} />
          </Item>
        ) : (
          <Item label={L.shipment}>
            <Code
              text={origin.shipmentCode}
              href={origin.shipmentId ? ADMIN_ROUTES.shipments.detail(origin.shipmentId) : null}
            />
          </Item>
        )}
        <Item label={L.failureCase}>
          <DeliveryFailureCaseDot
            status={origin.deliveryFailureCaseStatus}
            orderId={origin.orderId}
            title={L.openFailureCase}
          />
        </Item>
      </dl>
    </DetailSection>
  );
}
