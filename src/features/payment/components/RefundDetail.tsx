"use client";

import { useState } from "react";
import { Calculator, HandCoins, Landmark, Undo2 } from "lucide-react";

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
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailSection } from "@/components/shared/DetailSection";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { allowedRefundActions, allowedRefundRecordActions } from "../lifecycle";
import { useOrderRefund } from "../queries";

import { REFUND_COPY } from "./copy";
import { OrderPayablesSection } from "./credits/OrderPayablesSection";
import { RefundStateDot } from "./primitives";
import { RecordRefundDialog } from "./RecordRefundDialog";
import { useRefundCustomer } from "./RefundPayee";
import { RefundProfile } from "./RefundProfile";
import { RefundRecords } from "./RefundRecords";
import { RefundSettlements } from "./RefundSettlements";
import { VoidRefundDialog } from "./VoidRefundDialog";

import type { OrderRefund, RefundRecord } from "../types";

const L = PAYMENT_LABELS.refunds;

function RefundDetailContent({ orderId }: { orderId: string }) {
  const canRead = useCan(PAYMENT_REFUND_PERMISSIONS.read);
  const query = useOrderRefund(orderId, { enabled: canRead });
  useBreadcrumbLabel(orderId, query.data?.orderNumber);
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
  return <RefundPage refund={query.data} />;
}

/**
 * Cùng kiểu đầu trang với phiếu thu (backoffice-erp-ui mục 10–11): số đơn lớn, tình trạng hoàn ngay dưới, "Ghi đã hoàn" bên
 * phải. Below, in the order it is read before money goes out: to whom and how much, how that amount came about, what the
 * customer chose, what was already refunded.
 */
function RefundPage({ refund }: { refund: OrderRefund }) {
  const can = usePermissionChecker();
  const customer = useRefundCustomer(refund);
  const [recording, setRecording] = useState(false);
  const [voiding, setVoiding] = useState<RefundRecord | null>(null);
  const canRecord = allowedRefundActions(refund, can).includes("recordRefund");
  const debtOf = can(RECEIVABLES_REPORT_PERMISSIONS.viewPage) && customer.customer?.id;

  return (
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
      <RefundProfile refund={refund} customer={customer} />
      <div className="space-y-5">
        {(refund.settlements ?? []).length > 0 && (
          <DetailSection title={L.settlements} icon={Calculator}>
            <RefundSettlements refund={refund} />
          </DetailSection>
        )}
        {(refund.payables ?? []).length > 0 && (
          <DetailSection title={PAYABLE_LABELS.title} icon={HandCoins}>
            <OrderPayablesSection orderId={refund.orderId} showFigures={false} />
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
