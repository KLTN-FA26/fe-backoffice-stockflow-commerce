import { STOCK_SUMMARY_LABELS as L } from "../labels";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Câu lỗi tải của báo cáo (403 kho khác / 404 kho không còn / thiếu quyền đọc). */
export const STOCK_SUMMARY_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};
