"use client";

import { parseAsString, useQueryStates } from "nuqs";

import {
  PRINT_LIST_LABELS as P,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_SHAPE_LABELS,
  PRINT_TYPE_LABELS as T,
} from "@/constants";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { TypeListFilter } from "@/features/print-method/list-filters";

type Key = keyof TypeListFilter;
type Choice = "status" | "shape" | "material";
/** Nhãn tra theo chữ trên URL (có thể là giá trị lạ). */
const STATUS_LABELS: Readonly<Record<string, string>> = PRINT_METHOD_STATUS_LABELS;
const label = (labels: Readonly<Record<string, string>>, value: string | null) =>
  value ? (labels[value] ?? value) : P.all;

/**
 * Bộ lọc danh sách loại sản phẩm in trên URL (nuqs): ô tìm chính `typeQ`, lọc chữ `typeCode` / `typeName`, lựa chọn
 * `typeStatus` / `typeShape` / `typeMaterial`. Tiền tố `type` vì trang có tab "Mẫu chưa có loại" dùng chung URL.
 */
export function useTypeListFilters(materialNames: Readonly<Record<string, string>> = {}) {
  const [state, setState] = useQueryStates(
    {
      q: parseAsString.withDefault(""),
      code: parseAsString.withDefault(""),
      name: parseAsString.withDefault(""),
      status: parseAsString,
      shape: parseAsString,
      material: parseAsString,
    },
    {
      urlKeys: {
        q: "typeQ",
        code: "typeCode",
        name: "typeName",
        status: "typeStatus",
        shape: "typeShape",
        material: "typeMaterial",
      },
    },
  );
  const q = useDebouncedValue(state.q, 300);
  const code = useDebouncedValue(state.code, 300);
  const name = useDebouncedValue(state.name, 300);
  const filter: TypeListFilter = { ...state, q, code, name };

  const set = (key: Key, value: string | null) => void setState({ [key]: value || null });
  const toggle = (key: Choice, value: string) => set(key, state[key] === value ? null : value);
  const clearPanel = () => void setState({ status: null, shape: null, material: null });
  const reset = () =>
    void setState({ q: null, code: null, name: null, status: null, shape: null, material: null });
  const columnTerms = [
    state.code.trim() && P.columnTerm(T.colCode, state.code.trim()),
    state.name.trim() && P.columnTerm(T.colName, state.name.trim()),
  ].filter(Boolean);
  const active = Object.values(state).some((value) => Boolean(value?.trim()));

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
    {
      label: T.colStatus,
      value: label(STATUS_LABELS, state.status),
      active: Boolean(state.status),
      onClear: () => set("status", null),
    },
    {
      label: T.colShape,
      value: label(PRINT_SHAPE_LABELS, state.shape),
      active: Boolean(state.shape),
      onClear: () => set("shape", null),
    },
    {
      label: T.colMaterials,
      value: label(materialNames, state.material),
      active: Boolean(state.material),
      onClear: () => set("material", null),
    },
  ];

  return { state, filter, set, toggle, clearPanel, reset, active, summaryItems };
}

export type TypeListFilters = ReturnType<typeof useTypeListFilters>;
