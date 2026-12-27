"use client";

import { parseAsString, useQueryStates } from "nuqs";

import { DESIGN_LIBRARY_TABS } from "@/constants";

import { useUrlTab } from "@/hooks/use-url-filters";

import type { DesignLibraryTab } from "@/constants";

/** Bộ lọc chỉ có nghĩa ở một tab, và trang: đổi tab thì bỏ. */
const OWN_TO_A_TAB = {
  groupId: parseAsString,
  layout: parseAsString,
  family: parseAsString,
  page: parseAsString,
};

/** Tab đang xem của kho mẫu (`?kind=`). */
export function useLibraryTab() {
  const [tab, setTab] = useUrlTab("kind", DESIGN_LIBRARY_TABS, "BACKGROUND");
  const [, setOwn] = useQueryStates(OWN_TO_A_TAB);
  return [
    tab,
    (next: DesignLibraryTab) => {
      void setTab(next);
      void setOwn(null);
    },
  ] as const;
}
