import { FREIGHT_REPORT_LABELS as L } from "@/constants/labels-freight";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Câu lỗi tải của báo cáo (404 khách lọc không còn, thiếu quyền đọc). */
export const FREIGHT_REPORT_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};
