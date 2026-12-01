import { FREIGHT_OVERRUN_LABELS as L } from "@/constants/labels-freight";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Câu lỗi tải của hàng chờ / chi tiết yêu cầu duyệt (403 kho khác, 404, thiếu quyền đọc). */
export const FREIGHT_OVERRUN_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};

export const MONO = "font-[family-name:var(--font-mono)] tabular-nums";
