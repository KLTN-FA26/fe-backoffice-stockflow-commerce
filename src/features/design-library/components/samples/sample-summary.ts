import {
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_STATUS_LABELS,
  LIBRARY_SAMPLE_LABELS as S,
  SAMPLE_FAMILY_LABELS,
  SAMPLE_LAYOUT_LABELS,
} from "@/constants";

import { chip, dateText, quoted, range } from "../library-summary";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { SampleFilters } from "./useSampleFilters";

/** Chip của mọi bộ lọc đang bật ở tab Mẫu. */
export function sampleSummaryItems(filters: SampleFilters): ListSummaryItem[] {
  const { columns: c, set, status } = filters;
  return [
    chip(L.chipSearch, quoted(filters.filters.q), () => void filters.filters.setQ("")),
    chip(S.col.name, quoted(c.name), () => set({ name: "" })),
    chip(S.col.status, status ? DESIGN_LIBRARY_STATUS_LABELS[status] : "", () =>
      filters.setStatus(null),
    ),
    chip(S.col.layout, c.layout ? SAMPLE_LAYOUT_LABELS[c.layout] : "", () => set({ layout: null })),
    chip(S.family, c.family ? SAMPLE_FAMILY_LABELS[c.family] : "", () => set({ family: null })),
    chip(S.col.lastModifiedAt, range(c.changedFrom, c.changedTo, dateText), () =>
      set({ changedFrom: "", changedTo: "" }),
    ),
  ];
}
