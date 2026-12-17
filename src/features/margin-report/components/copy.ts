import { MARGIN_REPORT_LABELS as L } from "@/constants/labels-margin-report";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Câu lỗi tải của bảng (403 / 404 / thiếu quyền đọc). */
export const MARGIN_REPORT_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};
