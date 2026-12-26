"use client";

import { ADMIN_ROUTES } from "@/constants";
import { EINVOICE_PERMISSIONS, EINVOICE_ROUTES } from "@/constants/einvoice";
import { PAYMENT_REFUND_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { GOODS_RECEIPT_PERMISSIONS } from "@/constants/permissions";
import {
  RETURN_CHANNEL_LABELS,
  RETURN_LABELS,
  RETURN_OUTCOME_LABELS,
  RETURN_REASON_LABELS,
  RETURN_REFUSAL_REASON_LABELS,
} from "@/constants/labels-return";
import { RETURN_ROUTES } from "@/constants/returns";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Card } from "@/components/shared/Card";
import { FACT_LABEL_CLASS, FACT_VALUE_CLASS } from "@/components/shared/fact-classes";
import {
  LifecycleSteps,
  ObjectHeader,
  ProfileFact,
  ProfileFrame,
  rowFillSpans,
} from "@/components/shared/ObjectPage";

import { returnLifecycle } from "../return-lifecycle-steps";
import { refundKnown, returnOutcome } from "../selectors";

import { CodeLink, InfoList, InfoRow, MoneyFact, ReturnStatusDot, When } from "./primitives";
import { ReturnParcelList } from "./ReturnParcelList";

import type { ReactNode } from "react";
import type { ReturnRequest } from "../types";

const D = RETURN_LABELS.detail;

/** Đầu trang của yêu cầu (backoffice-erp-ui mục 10): số yêu cầu, trạng thái ngay dưới, thao tác bên phải. */
export function ReturnHeader({ ret, actions }: { ret: ReturnRequest; actions: ReactNode }) {
  return (
    <ObjectHeader
      name={ret.rmaNumber}
      status={<ReturnStatusDot status={ret.status} />}
      actions={actions}
    />
  );
}

/** Khung hồ sơ của yêu cầu: vòng đời, đơn, khách, lý do, nguồn, người gửi; mô tả của khách ở cuối khung. */
export function ReturnProfile({ ret }: { ret: ReturnRequest }) {
  const outcome = returnOutcome(ret);
  const flow = returnLifecycle(ret.status);
  const facts: [string, ReactNode][] = [
    [
      D.order,
      <CodeLink fact key="order" href={ADMIN_ROUTES.orders.detail(ret.orderId)}>
        {ret.orderNumber}
      </CodeLink>,
    ],
    // #286: tên + mã khách BE kèm sẵn — không cần quyền xem khách để thấy tên
    [
      D.customer,
      <CustomerName
        key="customer"
        id={ret.customerId}
        name={ret.customerName}
        code={ret.customerCode}
      />,
    ],
    [D.reason, RETURN_REASON_LABELS[ret.reasonCode]],
    [D.channel, RETURN_CHANNEL_LABELS[ret.channel]],
    [D.requestedAt, <When fact key="requested" iso={ret.requestedAt} />],
    [D.requestedBy, ret.requestedByName],
    // WF-05 F-20: yêu cầu xử lý xong 0 đồng không bao giờ đọc là "Đã hoàn tiền"
    [D.outcome, outcome && RETURN_OUTCOME_LABELS[outcome]],
  ];
  const shown = facts.filter(([, value]) => value);
  const spans = rowFillSpans(shown.length);
  const notes = [
    [D.description, ret.description],
    [D.lateClaim, ret.lateClaimReason],
    [D.cancellationReason, ret.cancellationReason],
  ].filter(([, value]) => value);
  return (
    <ProfileFrame
      label={D.general}
      head={
        flow && (
          <LifecycleSteps
            label={D.lifecycle}
            steps={flow.steps}
            current={flow.current}
            endTone={flow.endTone}
          />
        )
      }
      footer={
        notes.length > 0 ? (
          <dl className="space-y-1.5">
            {notes.map(([label, value]) => (
              <div key={label} className="flex flex-wrap items-baseline gap-x-2">
                <dt className={FACT_LABEL_CLASS}>{label}</dt>
                <dd className={`${FACT_VALUE_CLASS} min-w-0`}>{value}</dd>
              </div>
            ))}
          </dl>
        ) : undefined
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

/** Có bước nào đã xảy ra để hiện ở cột phải không (`ReturnProgressCard`). */
export function hasReturnProgress(ret: ReturnRequest): boolean {
  return !!ret.review || !!ret.receipt || refundKnown(ret) || ret.receiptDraftOpen === true;
}

/** Các bước đã xảy ra: quyết định của Sale, hàng về kho, hoàn tiền — mỗi phần chỉ hiện khi đã có. */
export function ReturnProgressCard({ ret }: { ret: ReturnRequest }) {
  const { review, receipt } = ret;
  const resolution = refundKnown(ret) ? ret.resolution : null;
  const parcels = receipt?.parcels ?? [];
  // BE-23: phiếu nháp đang đếm — giải thích vì sao chưa chốt nhận đủ / đề xuất / duyệt hoàn tiền được
  const draftOpen = ret.receiptDraftOpen === true;
  if (!hasReturnProgress(ret)) return null;
  const outcome = returnOutcome(ret);
  return (
    <Card className="space-y-4 text-[0.8125rem]">
      {review && (
        <section aria-label={D.review} className="space-y-2">
          <h3 className="text-ink-primary font-semibold">{D.review}</h3>
          <InfoList>
            <InfoRow label={D.decidedAt}>
              <When fact iso={review.decidedAt} />
            </InfoRow>
            {review.decidedByName && <InfoRow label={D.decidedBy}>{review.decidedByName}</InfoRow>}
            {review.returnDeadline && ret.status === "AWAITING_RETURN" && (
              <InfoRow label={D.returnDeadline}>
                <When fact iso={review.returnDeadline} withTime={false} />
              </InfoRow>
            )}
            {review.note && <InfoRow label={D.reviewNote}>{review.note}</InfoRow>}
            {review.rejectionReason && (
              <InfoRow label={D.rejectionReason}>{review.rejectionReason}</InfoRow>
            )}
          </InfoList>
        </section>
      )}
      {receipt && (
        <section aria-label={D.receipt} className="space-y-2">
          <h3 className="text-ink-primary font-semibold">{D.receipt}</h3>
          <InfoList>
            {/* Each parcel below names its receipt, its time and who took it in: these three only stand in for them */}
            {parcels.length === 0 && (
              <>
                <InfoRow label={D.receivedAt}>
                  <When fact iso={receipt.receivedAt} />
                </InfoRow>
                {receipt.receivedByName && (
                  <InfoRow label={D.receivedBy}>{receipt.receivedByName}</InfoRow>
                )}
              </>
            )}
            <InfoRow label={D.quarantine}>
              <span className="font-[family-name:var(--font-mono)]">
                {receipt.locationCode ?? "—"}
              </span>
            </InfoRow>
            {parcels.length === 0 && receipt.goodsReceiptId && (
              <InfoRow label={D.receiptLink}>
                <PermittedLink
                  permission={GOODS_RECEIPT_PERMISSIONS.viewPage}
                  href={RETURN_ROUTES.receipts.detail(receipt.goodsReceiptId)}
                  className="text-accent-text hover:underline"
                >
                  {D.openReceipt}
                </PermittedLink>
              </InfoRow>
            )}
          </InfoList>
          <ReturnParcelList parcels={parcels} />
        </section>
      )}
      {draftOpen && <p className="text-ink-secondary">{D.receiptDraftOpen}</p>}
      {resolution && (
        <section aria-label={D.resolution} className="space-y-2">
          <h3 className="text-ink-primary font-semibold">{D.resolution}</h3>
          <InfoList>
            <InfoRow label={D.settlementAmount}>
              <MoneyFact amount={resolution.settlementAmount} currency={ret.currency} />
            </InfoRow>
            <InfoRow label={D.proposedAt}>
              <When fact iso={resolution.proposedAt} />
            </InfoRow>
            {resolution.proposedByName && (
              <InfoRow label={D.proposedBy}>{resolution.proposedByName}</InfoRow>
            )}
            {resolution.note && <InfoRow label={D.reviewNote}>{resolution.note}</InfoRow>}
            {ret.refusalReason && (
              <InfoRow label={D.refusalReason}>
                {RETURN_REFUSAL_REASON_LABELS[ret.refusalReason]}
              </InfoRow>
            )}
            {ret.refusalReason && ret.refusalNote && (
              <InfoRow label={D.refusalNote}>{ret.refusalNote}</InfoRow>
            )}
            {resolution.settledAt && (
              <>
                <InfoRow label={D.settledAt}>
                  <When fact iso={resolution.settledAt} />
                </InfoRow>
                {resolution.settledByName && (
                  <InfoRow label={D.settledBy}>{resolution.settledByName}</InfoRow>
                )}
                <InfoRow label={D.offsetAmount}>
                  <MoneyFact amount={resolution.offsetAmount} currency={ret.currency} />
                </InfoRow>
                <InfoRow label={D.refundedAmount}>
                  <MoneyFact amount={resolution.refundedAmount} currency={ret.currency} />
                </InfoRow>
              </>
            )}
          </InfoList>
          {/* WF-05 Q-4 / TH-4: kết thúc không hoàn tiền — giá trị 0, không có gì ở màn hoàn tiền */}
          {outcome === "REFUSED" && <p className="text-ink-secondary">{D.refusedNote}</p>}
          {outcome === "NOTHING_TO_REFUND" && (
            <p className="text-ink-secondary">{D.closedWithoutRefund}</p>
          )}
          {resolution.settledAt && outcome === "REFUNDED" && (
            <div className="flex flex-wrap gap-3">
              <PermittedLink
                permission={PAYMENT_REFUND_PERMISSIONS.viewPage}
                href={PAYMENT_ROUTES.refunds.ofOrder(ret.orderId)}
                className="text-accent-text hover:underline"
                fallback={null}
              >
                {D.openRefunds}
              </PermittedLink>
              {resolution.vatAdjustmentRequired && (
                <PermittedLink
                  permission={EINVOICE_PERMISSIONS.viewPage}
                  href={EINVOICE_ROUTES.ofOrder(ret.orderId)}
                  className="text-accent-text hover:underline"
                  plainClassName="text-ink-secondary"
                >
                  {D.vatAdjustment}
                </PermittedLink>
              )}
            </div>
          )}
        </section>
      )}
    </Card>
  );
}
