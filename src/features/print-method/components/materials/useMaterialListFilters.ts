"use client";

import { parseAsString, useQueryStates } from "nuqs";

import {
  PRINT_LIST_LABELS as P,
  PRINT_MATERIAL_PAGE_LABELS as M,
  PRINT_MATERIAL_TONE_LABELS,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_SHAPE_LABELS,
} from "@/constants";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { MaterialListFilter } from "@/features/print-method/list-filters";

type Key = keyof MaterialListFilter;
type Choice = "status" | "shape" | "tone";
const STATUS_LABELS: Readonly<Record<string, string>> = PRINT_METHOD_STATUS_LABELS;
const label = (labels: Readonly<Record<string, string>>, value: string | null) =>
  value ? (labels[value] ?? value) : P.all;

/**
 * Bộ lọc danh sách chất liệu in trên URL (nuqs): ô tìm chính `q`, lọc chữ `code` / `name`, lựa chọn `status` /
 * `shape` / `tone`. BE trả cả danh sách, không có tham số tìm: lọc ở FE trên dòng đã tải.
 */
export function useMaterialListFilters() {
  const [state, setState] = useQueryStates({
    q: parseAsString.withDefault(""),
    code: parseAsString.withDefault(""),
    name: parseAsString.withDefault(""),
    status: parseAsString,
    shape: parseAsString,
    tone: parseAsString,
  });
  const q = useDebouncedValue(state.q, 300);
  const code = useDebouncedValue(state.code, 300);
  const name = useDebouncedValue(state.name, 300);
  const filter: MaterialListFilter = { ...state, q, code, name };

  const set = (key: Key, value: string | null) => void setState({ [key]: value || null });
  const toggle = (key: Choice, value: string) => set(key, state[key] === value ? null : value);
  const clearPanel = () => void setState({ status: null, shape: null, tone: null });
  const reset = () =>
    void setState({ q: null, code: null, name: null, status: null, shape: null, tone: null });
  const columnTerms = [
    state.code.trim() && P.columnTerm(M.colCode, state.code.trim()),
    state.name.trim() && P.columnTerm(M.colName, state.name.trim()),
  ].filter(Boolean);
  const active = Object.values(state).some((value) => Boolean(value?.trim()));
  const choiceChip = (key: Choice, title: string, labels: Readonly<Record<string, string>>) => ({
    label: title,
    value: label(labels, state[key]),
    active: Boolean(state[key]),
    onClear: () => set(key, null),
  });

  const summaryItems: ListSummaryItem[] = [
    {
      label: P.summarySearch,
      value: state.q.trim() ? `“${state.q.trim()}”` : P.unused,
      active: Boolean(state.q.trim()),
      onClear: () => set("q", null),
    },
    {
      label: P.summaryColumnSearch,
      value: columnTerms.join(", ") || P.unused,
      active: columnTerms.length > 0,
      onClear: () => void setState({ code: null, name: null }),
    },
    choiceChip("status", M.colStatus, STATUS_LABELS),
    choiceChip("shape", M.colShape, PRINT_SHAPE_LABELS),
    choiceChip("tone", M.colTone, PRINT_MATERIAL_TONE_LABELS),
  ];

  return { state, filter, set, toggle, clearPanel, reset, active, summaryItems };
}

export type MaterialListFilters = ReturnType<typeof useMaterialListFilters>;
