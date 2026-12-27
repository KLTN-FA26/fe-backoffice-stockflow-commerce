import { DESIGN_LIBRARY_LABELS as L, DESIGN_LIBRARY_STATUS_LABELS } from "@/constants";

import { formatDate } from "@/lib/format/date";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { LibraryFilters } from "./useLibraryFilters";

export const quoted = (value: string) => (value.trim() ? `“${value.trim()}”` : "");
/** Ngày gõ sai trên URL → hiện nguyên chữ. */
export const dateText = (value: string) => {
  try {
    return value ? formatDate(value) : "…";
  } catch {
    return value;
  }
};
export const range = (from: string, to: string, show: (value: string) => string) =>
  from || to ? `${show(from)} – ${show(to)}` : "";

export const chip = (label: string, value: string, onClear: () => void): ListSummaryItem => ({
  label,
  value,
  active: value !== "",
  onClear,
});

/** Chip của mọi bộ lọc đang bật; mỗi chip có nút bỏ riêng. */
export function librarySummaryItems(
  filters: LibraryFilters,
  groupName: string | undefined,
): ListSummaryItem[] {
  const { columns: c, set, status } = filters;
  return [
    chip(L.chipSearch, quoted(filters.filters.q), () => void filters.filters.setQ("")),
    chip(L.col.name, quoted(c.name), () => set({ name: "" })),
    chip(L.col.group, c.groupId ? (groupName ?? L.chipUnknownGroup) : "", () =>
      set({ groupId: null }),
    ),
    chip(L.col.colourCount, c.colourCount === null ? "" : String(c.colourCount), () =>
      set({ colourCount: null }),
    ),
    chip(L.col.status, status ? DESIGN_LIBRARY_STATUS_LABELS[status] : "", () =>
      filters.setStatus(null),
    ),
    chip(
      L.col.sortOrder,
      range(c.orderFrom, c.orderTo, (value) => value || "…"),
      () => set({ orderFrom: "", orderTo: "" }),
    ),
    chip(L.col.lastModifiedAt, range(c.changedFrom, c.changedTo, dateText), () =>
      set({ changedFrom: "", changedTo: "" }),
    ),
  ];
}
