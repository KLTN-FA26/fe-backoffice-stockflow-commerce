"use client";

import {
  ADMIN_ROUTES,
  PRICING_REQUEST_PERMISSIONS,
  QUOTE_PRICE_REVIEW_LABELS,
  QUOTE_STATUS_LABELS as S,
} from "@/constants";
import { QUOTE_DEAL_LABELS } from "@/constants/labels-quote-deal";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_PROJECT_LABELS } from "@/constants/labels-quote-project";
import { formatDate } from "@/lib/format/date";
import { formatDeliveryAddress } from "@/features/quote/delivery-selectors";
import { quoteProjectLabel } from "@/features/quote/project-selectors";
import { isExpired } from "@/features/quote/selectors";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import {
  fillRowSpan,
  LifecycleSteps,
  ProfileFact,
  ProfileFrame,
  rowFillSpans,
} from "@/components/shared/ObjectPage";

import type { ReactNode } from "react";
import type { Quote } from "@/features/quote/types";

const R = QUOTE_FORM_LABELS.request;

/** Luồng chính (QUOTE_TRANSITIONS): nháp → đã gửi → đã chấp nhận → đã tạo đơn; nhánh rẽ nối thêm làm bước cuối. Nhãn lấy
 * nguyên văn `QUOTE_STATUS_LABELS`. */
const MAIN = [S.DRAFT, S.SENT, S.ACCEPTED, S.CONVERTED];
/** While its prices wait for the Sales Manager the draft stands on a step of its own, in the header's words. */
const WAITING_PRICE = [S.DRAFT, QUOTE_PRICE_REVIEW_LABELS.badge, S.SENT, S.ACCEPTED, S.CONVERTED];
function lifecycle(quote: Quote): { steps: string[]; current: number } {
  switch (quote.status) {
    case "DRAFT":
      return quote.priceReviewPending
        ? { steps: WAITING_PRICE, current: 1 }
        : { steps: MAIN, current: 0 };
    case "SENT":
      return { steps: MAIN, current: 1 };
    case "CHANGES_REQUESTED":
      return { steps: [S.DRAFT, S.SENT, S.CHANGES_REQUESTED], current: 2 };
    case "ACCEPTED":
      return { steps: MAIN, current: 2 };
    case "CONVERTED":
      return { steps: MAIN, current: 3 };
    case "EXPIRED":
      return { steps: [S.DRAFT, S.SENT, S.EXPIRED], current: 2 };
    case "CANCELLED":
      return { steps: [S.DRAFT, S.CANCELLED], current: 1 };
  }
}

/** The short facts of the frame, only those the quote has: a cell with nothing to say is left out, never a dash. */
function overviewFacts(quote: Quote): [string, ReactNode][] {
  const expired = quote.status === "SENT" && isExpired(quote.validUntil);
  const facts: [string, ReactNode][] = [
    // Flow audit 2026-12-03 §2: dự án thiết kế, hoặc nhãn báo giá cũ.
    [QUOTE_PROJECT_LABELS.field, quoteProjectLabel(quote, QUOTE_PROJECT_LABELS)],
    [
      "Hiệu lực đến",
      <span key="valid" className={expired ? "text-danger" : undefined}>
        {formatDate(quote.validUntil)}
        {expired ? " — Hết hiệu lực" : ""}
      </span>,
    ],
    [
      QUOTE_FORM_LABELS.deliverBy,
      quote.requestedDeliveryDate ? formatDate(quote.requestedDeliveryDate) : null,
    ],
    // QF (HOP-DONG-API-2 §C1, E-BO1): the delivery plan the quote is priced for.
    [
      R.batches,
      quote.plannedDeliveryBatches != null
        ? `${quote.plannedDeliveryBatches} ${R.batchesUnit}`
        : null,
    ],
    // HOP-DONG-API 2026-12-18 §6.7: the pricing request the quote stands on (null on old quotes).
    [
      R.number,
      quote.pricingRequest && (
        <PermittedLink
          key="request"
          permission={PRICING_REQUEST_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.pricingRequests.detail(quote.pricingRequest.id)}
          className="text-accent-text font-mono hover:underline"
          plainClassName="font-mono"
        >
          {QUOTE_DEAL_LABELS.requestOf(
            quote.pricingRequest.requestNumber,
            quote.pricingRequest.revisionNo,
          )}
        </PermittedLink>
      ),
    ],
  ];
  return facts.filter(([, value]) => value != null);
}

/** The address the customer sees and accepts — the snapshot, kept when the book entry is deleted; else the province. */
function deliveryAddress(quote: Quote): ReactNode {
  if (!quote.deliveryAddress) return quote.deliveryProvinceName ?? null;
  return (
    <>
      {formatDeliveryAddress(quote.deliveryAddress)}
      {quote.deliveryAddressId == null && (
        <span className="text-ink-tertiary"> ({R.removedFromBook})</span>
      )}
    </>
  );
}

/**
 * Khung hồ sơ báo giá (backoffice-erp-ui B11, GIAO-DIEN §2.2): vòng đời nằm ngang ở đầu khung; dự án, hiệu lực, giao trước
 * ngày, số đợt, yêu cầu giá, địa chỉ giao (không cắt) — rồi điều khoản ở cuối. Khách đã ở đầu trang nên không lặp lại; ô
 * không có giá trị thì bỏ (B11c). Không có kho dự kiến xuất (chủ dự án 18/12/2026: kho là của phương án Điều phối khoá
 * trên yêu cầu giá). Bản sửa ở tên báo giá, số dòng ở bảng, các mốc tạo / gửi / phản hồi ở tab Lịch sử; việc tiếp theo ở
 * dải thông báo.
 */
export function QuoteOverviewPanel({ quote }: { quote: Quote }) {
  const flow = lifecycle(quote);
  const facts = overviewFacts(quote);
  const address = deliveryAddress(quote);
  // The address ends the last row; one column is too narrow for it, so it then has a row of its own.
  const beside = address != null && facts.length % 4 !== 3;
  const spans = beside ? facts.map(() => 1 as const) : rowFillSpans(facts.length);
  return (
    <ProfileFrame
      label="Hồ sơ báo giá"
      head={<LifecycleSteps label="Vòng đời báo giá" steps={flow.steps} current={flow.current} />}
      footer={
        quote.terms ? (
          <div className="space-y-1">
            <p className="text-ink-secondary text-[0.8125rem]">{QUOTE_FORM_LABELS.terms.label}</p>
            <p className="text-ink-primary text-sm leading-relaxed whitespace-pre-line">
              {quote.terms}
            </p>
          </div>
        ) : undefined
      }
    >
      {facts.map(([label, value], index) => (
        <ProfileFact key={label} label={label} span={spans[index]}>
          {value}
        </ProfileFact>
      ))}
      {address != null && (
        <ProfileFact label={R.address} span={beside ? fillRowSpan(facts.length) : 4}>
          {address}
        </ProfileFact>
      )}
    </ProfileFrame>
  );
}
