import { MARKED_ANSWERS_LABELS, USAGE_LABELS } from "@/constants/labels-assistant-admin";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

const M = MARKED_ANSWERS_LABELS;

/** Chữ của `LoadErrorState` cho hai trang quản trị trợ lý (403 → "Bạn không có quyền" + câu riêng). */
export const MARKED_ANSWERS_COPY: LoadErrorCopy = {
  pageTitle: M.pageTitle,
  notFoundTitle: M.notFoundTitle,
  notFoundDescription: M.notFoundDescription,
  forbiddenDescription: M.forbiddenDescription,
  noReadDescription: M.noReadDescription,
};

export const USAGE_COPY: LoadErrorCopy = {
  pageTitle: USAGE_LABELS.pageTitle,
  notFoundTitle: M.notFoundTitle,
  notFoundDescription: M.notFoundDescription,
  forbiddenDescription: USAGE_LABELS.forbiddenDescription,
  noReadDescription: USAGE_LABELS.noReadDescription,
};
