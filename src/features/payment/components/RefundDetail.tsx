"use client";

import { useState } from "react";
import { Calculator, HandCoins, Landmark, Undo2 } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYABLE_LABELS } from "@/constants/labels-payment-credit";
import {
  PAYMENT_REFUND_PERMISSIONS,
  PAYMENT_ROUTES,
  RECEIVABLES_REPORT_PERMISSIONS,
} from "@/constants/payment";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailSection } from "@/components/shared/DetailSection";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import {
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
  rowFillSpans,
} from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { allowedRefundActions, allowedRefundRecordActions } from "../lifecycle";
import { useOrderRefund } from "../queries";

import { REFUND_COPY } from "./copy";
import { OrderPayablesSection } from "./credits/OrderPayablesSection";
import { CodeLink, MoneyFact, RefundStateDot } from "./primitives";
import { RecordRefundDialog } from "./RecordRefundDialog";
import { RefundRecords } from "./RefundRecords";
import { RefundSettlements } from "./RefundSettlements";
import { VoidRefundDialog } from "./VoidRefundDialog";

import type { ReactNode } from "react";
import type { OrderRefund, RefundRecord } from "../types";

const L = PAYMENT_LABELS.refunds;

/** Khung hồ sơ: đơn, khách và các số phải hoàn (docs 15 §4.5); lời nhắc ở chân khung. */
function RefundProfile({ refund }: { refund: OrderRefund }) {
  // #286: khách của đơn lấy từ ghi nhận hoàn (BE kèm tên + mã) — không tra danh mục khách
  const customer = refund.records?.[0];
  const feeOwed = refund.feeOwed ?? 0;
  const money = (amount: number) => <MoneyFact amount={amount} currency={refund.currency} />;
  const facts: [string, ReactNode][] = [
    [
      PAYMENT_LABELS.columns.order,
      <CodeLink key="order" fact href={ADMIN_ROUTES.orders.payment(refund.orderId)}>
        {refund.orderNumber}
      </CodeLink>,
    ],
    [
      PAYMENT_LABELS.receipts.customerChip,
      customer && (
        <CustomerName
          id={customer.customerId}
          name={customer.customerName}
          code={customer.customerCode}
        />
      ),
    ],
    [L.refundable, money(refund.refundable)],
    [L.refunded, money(refund.refunded)],
    // P8 (BR-39, docs 15 §5.2): phần khách giữ làm khoản trừ không còn phải hoàn
    [PAYABLE_LABELS.figures.credited, money(refund.credited ?? 0)],
    [L.remaining, money(refund.remaining)],
    [L.orderFeeOwed, feeOwed > 0 && money(feeOwed)],
  ];
  const shown = facts.filter(([, value]) => value);
  const spans = rowFillSpans(shown.length);
  return (
    <ProfileFrame
      label={L.summary}
      footer={
        <div className="space-y-1 text-xs">
          {feeOwed > 0 && <p className="text-warning-ink">{L.orderFeeOwedHint}</p>}
          <p className="text-ink-tertiary">{L.outsideNote}</p>
        </div>
      }
    >
      {shown.map(([label, value], index) => (
        <ProfileFact key={label} label={label} span={spans[index]}>
          {value}
        </ProfileFact>
      ))}
    </ProfileFrame>
  );
}

function RefundDetailContent({ orderId }: { orderId: string }) {
  const canRead = useCan(PAYMENT_REFUND_PERMISSIONS.read);
  const can = usePermissionChecker();
  const query = useOrderRefund(orderId, { enabled: canRead });
  useBreadcrumbLabel(orderId, query.data?.orderNumber);
  const [recording, setRecording] = useState(false);
  const [voiding, setVoiding] = useState<RefundRecord | null>(null);
  const back = { href: PAYMENT_ROUTES.refunds.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={REFUND_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={REFUND_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const refund = query.data;
  const canRecord = allowedRefundActions(refund, can).includes("recordRefund");
  // The BE names the customer only on what was recorded as refunded
  const debtOf = can(RECEIVABLES_REPORT_PERMISSIONS.viewPage) && refund.records?.[0]?.customerId;

  return (
    // Cùng kiểu đầu trang với phiếu thu (backoffice-erp-ui mục 10–11): số đơn lớn, tình trạng hoàn ngay dưới, "Ghi nhận đã
    // hoàn" bên phải, khung hồ sơ, rồi các lần tính và ghi nhận. Không nút quay lại — breadcrumb.
    <div className="surface-soft surface-compact">
      <ObjectHeader
        name={refund.orderNumber}
        status={<RefundStateDot status={refund.refundStatus} />}
        actions={
          <ObjectActions
            split
            menuLabel={L.moreActions}
            hasMenu={!!debtOf}
            primary={
              canRecord && (
                <ActionTrigger
                  icon={Undo2}
                  label={L.recordAction}
                  onClick={() => setRecording(true)}
                />
              )
            }
          >
            {debtOf && (
              <ActionTrigger
                icon={Landmark}
                label={PAYMENT_LABELS.order.customerDebt}
                href={PAYMENT_ROUTES.receivablesOf(debtOf)}
              />
            )}
          </ObjectActions>
        }
      />
      <RefundProfile refund={refund} />
      <div className="space-y-5">
        {(refund.payables ?? []).length > 0 && (
          <DetailSection title={PAYABLE_LABELS.title} icon={HandCoins}>
            <OrderPayablesSection orderId={refund.orderId} showFigures={false} />
          </DetailSection>
        )}
        {(refund.settlements ?? []).length > 0 && (
          <DetailSection title={L.settlements} icon={Calculator}>
            <RefundSettlements refund={refund} />
          </DetailSection>
        )}
        <RefundRecords
          records={refund.records ?? []}
          canVoid={(record) => allowedRefundRecordActions(record, can).includes("voidRefundRecord")}
          onVoid={setVoiding}
        />
      </div>
      <RecordRefundDialog refund={recording ? refund : null} onClose={() => setRecording(false)} />
      <VoidRefundDialog record={voiding} onClose={() => setVoiding(null)} />
    </div>
  );
}

/** Số tiền phải hoàn của một đơn, các lần tính và các lần ghi nhận đã hoàn (docs 15 §4.5, BR-14). */
export function RefundDetail({ orderId }: { orderId: string }) {
  return (
    <PermissionBoundary permissions={[PAYMENT_REFUND_PERMISSIONS.viewPage]}>
      <RefundDetailContent orderId={orderId} />
    </PermissionBoundary>
  );
}
