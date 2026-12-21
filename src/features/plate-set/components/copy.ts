import { PLATE_SET_LABELS } from "@/constants/labels-plate-set";

import type { LoadErrorCopy } from "@/components/backoffice/LoadErrorState";

const L = PLATE_SET_LABELS;

export const PLATE_SET_COPY: LoadErrorCopy = {
  pageTitle: L.pageTitle,
  notFoundTitle: L.notFoundTitle,
  notFoundDescription: L.notFoundDescription,
  forbiddenDescription: L.forbiddenDescription,
  noReadDescription: L.noReadDescription,
};
