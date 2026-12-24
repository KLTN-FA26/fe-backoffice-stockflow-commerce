"use client";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS, QUOTE_STATUS_LABELS as S } from "@/constants";
import { QUOTE_DEAL_LABELS } from "@/constants/labels-quote-deal";
import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { QUOTE_PROJECT_LABELS } from "@/constants/labels-quote-project";
import { formatDate } from "@/lib/format/date";
import { formatDeliveryAddress } from "@/features/quote/delivery-selectors";
import { quoteProjectLabel } from "@/features/quote/project-selectors";
import { isExpired } from "@/features/quote/selectors";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { LifecycleSteps, ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";

import type { Quote } from "@/features/quote/types";

const R = QUOTE_FORM_LABELS.request;
const DASH = <span className="text-ink-tertiary font-normal">—</span>;

/** Luồng chính (QUOTE_TRANSITIONS): nháp → đã gửi → đã chấp nhận → đã tạo đơn; nhánh rẽ nối thêm làm bước cuối. Nhãn lấy
 * nguyên văn `QUOTE_STATUS_LABELS`. */
const MAIN = [S.DRAFT, S.SENT, S.ACCEPTED, S.CONVERTED];
function lifecycle(status: Quote["status"]): { steps: string[]; current: number } {
  switch (status) {
    case "DRAFT":
      return { steps: MAIN, current: 0 };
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

/**
 * Khung hồ sơ báo giá (backoffice-erp-ui B11, GIAO-DIEN §2.2): vòng đời nằm ngang ở đầu khung; khách, dự án, hiệu lực,
 * giao trước ngày, số đợt, yêu cầu giá, địa chỉ giao (không cắt) — rồi điều khoản ở cuối. Không có kho dự kiến xuất (chủ
 * dự án 18/12/2026: kho là của phương án Điều phối khoá trên yêu cầu giá). Bản
 * sửa ở tên báo giá, số dòng ở bảng, các mốc tạo / gửi / phản hồi ở tab Lịch sử; việc tiếp theo ở dải thông báo.
 */
export function QuoteOverviewPanel({ quote }: { quote: Quote }) {
  const expired = quote.status === "SENT" && isExpired(quote.validUntil);
  const flow = lifecycle(quote.status);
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
      <ProfileFact label="Khách hàng">
        {/* #286: tên / mã khách BE kèm sẵn → không tra `GET /customers/{id}` khi đã có tên */}
        <CustomerName id={quote.customerId} name={quote.customerName} code={quote.customerCode} />
      </ProfileFact>
      {/* Flow audit 2026-12-03 §2: dự án thiết kế, hoặc nhãn báo giá cũ. */}
      <ProfileFact label={QUOTE_PROJECT_LABELS.field}>
        {quoteProjectLabel(quote, QUOTE_PROJECT_LABELS)}
      </ProfileFact>
      <ProfileFact label="Hiệu lực đến">
        <span className={expired ? "text-danger" : "tabular-nums"}>
          {formatDate(quote.validUntil)}
          {expired ? " — Hết hiệu lực" : ""}
        </span>
      </ProfileFact>
      <ProfileFact label={QUOTE_FORM_LABELS.deliverBy}>
        {quote.requestedDeliveryDate ? formatDate(quote.requestedDeliveryDate) : DASH}
      </ProfileFact>
      {/* QF (HOP-DONG-API-2 §C1, E-BO1): the delivery plan the quote is priced for. */}
      <ProfileFact label={R.batches}>
        {quote.plannedDeliveryBatches != null ? (
          <span className="tabular-nums">
            {quote.plannedDeliveryBatches} {R.batchesUnit}
          </span>
        ) : (
          DASH
        )}
      </ProfileFact>
      {/* HOP-DONG-API 2026-12-18 §6.7: the pricing request the quote stands on (null on old quotes). */}
      <ProfileFact label={R.number}>
        {quote.pricingRequest ? (
          <PermittedLink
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
        ) : (
          DASH
        )}
      </ProfileFact>
      {/* Two cells: with the six above the frame's last row is full (no grey gap). The address the customer sees and accepts — the snapshot, kept when the book entry is deleted. */}
      <ProfileFact label={R.address} span={2}>
        {quote.deliveryAddress ? (
          <span>
            {formatDeliveryAddress(quote.deliveryAddress)}
            {quote.deliveryAddressId == null && (
              <span className="text-ink-tertiary"> ({R.removedFromBook})</span>
            )}
          </span>
        ) : (
          (quote.deliveryProvinceName ?? DASH)
        )}
      </ProfileFact>
    </ProfileFrame>
  );
}
