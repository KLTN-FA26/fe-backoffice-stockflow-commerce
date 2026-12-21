"use client";

import {
  INK_MODE_LABELS,
  INK_MODES,
  OVER_LIMIT_POLICIES,
  OVER_LIMIT_POLICY_LABELS,
  PRINT_LIST_LABELS as P,
  PRINT_METHOD_LABELS as L,
  PRINT_METHOD_STATUS_LABELS,
  PRINT_METHOD_STATUSES,
} from "@/constants";

import { ColumnFilterButton, HeaderOptionFilter } from "@/components/shared/ColumnHeaderFilter";

import type { MethodListFilters } from "./useMethodListFilters";

const options = (values: readonly string[], labels: Readonly<Record<string, string>>) =>
  values.map((value) => ({ value, label: labels[value] ?? value }));
const TEXT = { searchPlaceholder: P.filterSearch, emptyLabel: P.filterEmpty };

/** Lọc trên header từng cột dữ liệu của danh sách cách in (cùng khoá URL với "Bộ lọc"). */
export function methodHeaderFilters(filters: MethodListFilters, colourLimits: readonly number[]) {
  const { state, set } = filters;
  const text = (key: "code" | "name" | "order", label: string, placeholder: string) => (
    <ColumnFilterButton
      label={label}
      placeholder={placeholder}
      value={state[key]}
      onChange={(value) => set(key, value)}
    />
  );
  const choice = (
    key: "status" | "ink" | "policy" | "colours",
    label: string,
    choices: { value: string; label: string }[],
  ) => (
    <HeaderOptionFilter
      label={label}
      value={state[key]}
      options={choices}
      onChange={(value) => set(key, value)}
      {...TEXT}
    />
  );
  return {
    code: text("code", L.colCode, L.filterCode),
    name: text("name", L.colName, L.filterName),
    inkMode: choice("ink", L.colInk, options(INK_MODES, INK_MODE_LABELS)),
    maxColours: choice(
      "colours",
      L.colColours,
      colourLimits.map((n) => ({ value: String(n), label: String(n) })),
    ),
    policy: choice("policy", L.colPolicy, options(OVER_LIMIT_POLICIES, OVER_LIMIT_POLICY_LABELS)),
    order: text("order", L.colOrder, P.filterSearch),
    status: choice(
      "status",
      L.colStatus,
      options(PRINT_METHOD_STATUSES, PRINT_METHOD_STATUS_LABELS),
    ),
  };
}
