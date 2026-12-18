import { PRICING_REQUEST_LABELS as L } from "@/constants/labels-pricing-request";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

/** Câu lỗi tải của màn yêu cầu xin giá. */
export const PRICING_REQUEST_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};
