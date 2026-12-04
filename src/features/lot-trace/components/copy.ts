import { LOT_TRACE_LABELS as L } from "../labels";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Câu lỗi tải của truy xuất lô (404 lô không có / không thuộc kho được xem, 403 kho khác, thiếu quyền đọc). */
export const LOT_TRACE_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};
