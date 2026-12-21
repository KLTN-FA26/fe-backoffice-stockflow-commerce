"use client";

import { parseAsString, useQueryStates } from "nuqs";

import {
  INK_MODE_LABELS,
  OVER_LIMIT_POLICY_LABELS,
  PRINT_LIST_LABELS as P,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_STATUS_LABELS,
} from "@/constants";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import type { ListSummaryItem } from "@/components/shared/ListToolbar";
import type { MethodListFilter } from "@/features/print-method/list-filters";

type Key = keyof MethodListFilter;
/** Nhãn tra theo chữ trên URL (có thể là giá trị lạ). */
const STATUS_LABELS: Readonly<Record<string, string>> = PRINT_METHOD_STATUS_LABELS;
const TEXT_KEYS = ["code", "name", "order"] as const satisfies readonly Key[];

/**
 * Bộ lọc danh sách cách in trên URL (nuqs, data-table-mode-a §4.1): ô tìm chính `q`, lọc chữ trên header `code` / `name`
 * / `order`, lựa chọn `status` / `ink` / `policy` / `colours`. F5 và gửi link giữ nguyên. Chữ debounce 300 ms.
 */
export function useMethodListFilters() {
  const [state, setState] = useQueryStates({
    q: parseAsString.withDefault(""),
    code: parseAsString.withDefault(""),
    name: parseAsString.withDefault(""),
    order: parseAsString.withDefault(""),
    status: parseAsString,
    ink: parseAsString,
    policy: parseAsString,
    colours: parseAsString,
  });
  const q = useDebouncedValue(state.q, 300);
  const code = useDebouncedValue(state.code, 300);
  const name = useDebouncedValue(state.name, 300);
  const order = useDebouncedValue(state.order, 300);
  const filter: MethodListFilter = { ...state, q, code, name, order };

  const set = (key: Key, value: string | null) => void setState({ [key]: value || null });
  /** Chọn lại đúng giá trị đang chọn thì bỏ (một lựa chọn — BE / dữ liệu chỉ có một giá trị). */
  const toggle = (key: "status" | "ink" | "policy" | "colours", value: string) =>
    set(key, state[key] === value ? null : value);
  const clearPanel = () => void setState({ status: null, ink: null, policy: null });
  const reset = () =>
    void setState({
      q: null,
      code: null,
      name: null,
      order: null,
      status: null,
      ink: null,
      policy: null,
      colours: null,
    });

  const columnTerms = TEXT_KEYS.filter((key) => state[key].trim()).map((key) =>
    P.columnTerm({ code: L.colCode, name: L.colName, order: L.colOrder }[key], state[key].trim()),
  );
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
      onClear: () => void setState({ code: null, name: null, order: null }),
    },
    {
      label: L.colStatus,
      value: state.status ? (STATUS_LABELS[state.status] ?? state.status) : P.all,
      active: Boolean(state.status),
      onClear: () => set("status", null),
    },
    {
      label: L.colInk,
      value: state.ink ? (INK_MODE_LABELS[state.ink] ?? state.ink) : P.all,
      active: Boolean(state.ink),
      onClear: () => set("ink", null),
    },
    {
      label: L.colPolicy,
      value: state.policy ? (OVER_LIMIT_POLICY_LABELS[state.policy] ?? state.policy) : P.all,
      active: Boolean(state.policy),
      onClear: () => set("policy", null),
    },
    {
      label: L.colColours,
      value: state.colours ?? P.all,
      active: Boolean(state.colours),
      onClear: () => set("colours", null),
    },
  ];

  return { state, filter, set, toggle, clearPanel, reset, active, summaryItems };
}

export type MethodListFilters = ReturnType<typeof useMethodListFilters>;
