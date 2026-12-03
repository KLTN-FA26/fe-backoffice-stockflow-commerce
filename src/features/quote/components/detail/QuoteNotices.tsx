"use client";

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
