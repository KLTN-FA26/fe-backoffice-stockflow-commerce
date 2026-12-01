"use client";

import {
  FREIGHT_BOOKING_LABELS as FB,
  FREIGHT_BUDGET_STATUS_LABELS,
  FREIGHT_OVERRUN_LABELS,
  FREIGHT_PRICE_SOURCE_LABELS,
} from "@/constants/labels-freight";
import { FREIGHT_OVERRUN_REVIEW_STATUS } from "@/constants/statuses";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatRatePercent } from "@/lib/format/number";

import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { DetailSection } from "@/components/shared/DetailSection";

import { overrunText, vehicleText } from "../selectors";
import { MONO } from "./copy";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { FreightOverrunReview } from "../types";

const D = FREIGHT_OVERRUN_LABELS.detail;
const C = FREIGHT_OVERRUN_LABELS.columns;
const DASH = "—";
const money = (amount: number | null) => (amount == null ? DASH : formatMoney(amount, "VND"));

type OrderRow = FreightOverrunReview["orders"][number];
const ORDER_COLUMNS: ColumnDef<OrderRow>[] = [
  {
    key: "order",
    header: C.orderNumber,
    cell: (row) => <span className={MONO}>{row.orderNumber ?? DASH}</span>,
  },
  { key: "customer", header: C.customer, cell: (row) => row.customerName ?? DASH },
];

/** "Yêu cầu" và "Ngân sách" (VC-11, VC-12): giá xin đặt chưa VAT so với ngân sách của hàng trên xe. */
export function FreightOverrunRequestPanels({ review }: { review: FreightOverrunReview }) {
  return (
    <>
      <DetailPanel title={D.request}>
        <FactGrid>
          <Fact label={D.warehouse}>{review.warehouseName ?? DASH}</Fact>
          <Fact label={D.carrier}>{review.carrierName ?? DASH}</Fact>
          <Fact label={D.vehicleType}>{vehicleText(review)}</Fact>
          <Fact label={D.price} mono>
            {formatMoney(review.priceExclVat, "VND")}
          </Fact>
          <Fact label={D.priceSource}>{FREIGHT_PRICE_SOURCE_LABELS[review.priceSource]}</Fact>
          {review.serviceCode && (
            <Fact label={D.serviceCode} mono>
              {review.serviceCode}
            </Fact>
          )}
          <Fact label={D.pickupAt}>
            {review.pickupAt ? formatDateTime(review.pickupAt) : D.pickupEarliest}
          </Fact>
          <Fact label={D.requestedBy}>
            {review.requestedByName ?? DASH}
            <span className="text-ink-tertiary block font-normal">
              {formatDateTime(review.requestedAt)}
            </span>
          </Fact>
        </FactGrid>
      </DetailPanel>
      <DetailPanel title={D.budget} description={FREIGHT_BUDGET_STATUS_LABELS[review.budgetStatus]}>
        <FactGrid>
          <Fact label={FB.budget} mono>
            {money(review.freightBudget)}
          </Fact>
          <Fact label={FB.threshold}>{formatRatePercent(review.thresholdPercent)}</Fact>
          <Fact label={FB.approvalLimit} mono>
            {money(review.approvalLimit)}
          </Fact>
          <Fact label={FB.overrun}>{overrunText(review)}</Fact>
        </FactGrid>
      </DetailPanel>
      <DetailPanel title={D.note}>
        <p className="text-ink-primary text-[0.8125rem] whitespace-pre-line">
          {review.requestNote}
        </p>
      </DetailPanel>
    </>
  );
}

/** "Kết quả" khi đã quyết, rồi "Đơn trên xe" (bảng tự có khung — `DetailSection bare`, backoffice-erp-ui §14). */
export function FreightOverrunOutcomePanels({ review }: { review: FreightOverrunReview }) {
  const approved = review.status === FREIGHT_OVERRUN_REVIEW_STATUS.APPROVED;
  return (
    <>
      {review.decidedAt && (
        <DetailPanel
          title={D.decision}
          description={approved ? (review.usable ? D.usable : D.notUsable) : undefined}
        >
          <FactGrid columns={3}>
            <Fact label={D.decidedBy}>{review.decidedByName ?? DASH}</Fact>
            <Fact label={D.decidedAt}>{formatDateTime(review.decidedAt)}</Fact>
            <Fact label={approved ? D.decisionNote : D.rejectReason}>
              <span className="whitespace-pre-line">{review.decisionNote ?? DASH}</span>
            </Fact>
          </FactGrid>
        </DetailPanel>
      )}
      <DetailSection title={D.orders} bare>
        <DataTable data={review.orders} columns={ORDER_COLUMNS} rowKey={(row) => row.orderId} />
      </DetailSection>
    </>
  );
}
