import { FREIGHT_PNL_LABELS as L } from "@/constants/labels-freight-pnl";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Câu lỗi tải của báo cáo lãi / lỗ vận chuyển. */
export const FREIGHT_PNL_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};
