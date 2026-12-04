"use client";

import { QUOTE_REVISION_LABELS as R } from "@/constants/labels-quote-project";
import { formatDateTime } from "@/lib/format/date";
import { lastChangeRequest } from "@/features/quote/selectors";
import { Notice } from "@/components/shared/Notice";

import type { Quote } from "@/features/quote/types";

/**
 * Bản nháp sửa: BE xoá `customerFeedback` khi mở bản sửa, ý khách chỉ còn ở dòng lịch sử CHANGES_REQUESTED cuối.
 * Dùng chung cho trang chi tiết và đầu form sửa.
 */
export function ChangeRequestNotice({ history }: { history: Quote["history"] }) {
  const request = lastChangeRequest(history);
  if (!request) return null;
  return (
    <Notice tone="warning">
      <strong>
        Khách yêu cầu sửa (bản {request.revision}, {formatDateTime(request.at)}):
      </strong>{" "}
      <span className="whitespace-pre-line">{request.feedback ?? "Không ghi nội dung."}</span>
    </Notice>
  );
}

/** Nháp Sale đã thu hồi (flow audit 2026-12-03 §3.3, BE `revisionCause` SALES_WITHDRAWN): lý do Sale ghi, khách cũng đọc. */
export function WithdrawnText({ quote }: { quote: Quote }) {
  return (
    <>
      <strong>{R.withdrawnTitle(quote.revision)}</strong>{" "}
      <span className="whitespace-pre-line">{quote.revisionNote ?? R.noNote}</span>{" "}
      <span className="text-ink-secondary">{R.revisingNote}</span>
    </>
  );
}

/** Đầu form sửa nháp: vì sao báo giá đang là nháp — Sale thu hồi, hoặc khách yêu cầu sửa. */
export function RevisionNotice({ quote }: { quote: Quote }) {
  if (quote.status !== "DRAFT") return null;
  if (quote.revisionCause === "SALES_WITHDRAWN")
    return (
      <Notice tone="info">
        <WithdrawnText quote={quote} />
      </Notice>
    );
  return <ChangeRequestNotice history={quote.history} />;
}
