"use client";

import {
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { VARIANT_STATUSES } from "../../variant-schemas";

import type { VariantListParams } from "../../variant-list-schemas";

const PARSERS = {
  q: parseAsString.withDefault(""),
  sku: parseAsString.withDefault(""),
  product: parseAsString,
  category: parseAsString,
  status: parseAsArrayOf(parseAsStringLiteral(VARIANT_STATUSES)).withDefault([]),
  page: parseAsInteger.withDefault(1),
  sort: parseAsString.withDefault(""),
};

/** Khoá URL riêng của trang (`v…`) để không đụng lọc của trang khác khi chuyển qua lại. */
const URL_KEYS = {
  q: "vQ",
  sku: "vSku",
  product: "vProduct",
  category: "vCategory",
  status: "vStatus",
  page: "vPage",
  sort: "vSort",
} as const;

/**
 * Lọc danh sách biến thể — toàn bộ trên URL (nuqs), mỗi lọc một khoá. Mọi lọc đều có tham số BE
 * (`GET /variants`) nên gửi thẳng lên server; chữ gõ chờ 300 ms. Đổi lọc → về trang 1.
 */
export function useVariantListFilters(pageSize: number) {
  const [state, setState] = useQueryStates(PARSERS, { urlKeys: URL_KEYS });
  const q = useDebouncedValue(state.q, 300);
  const sku = useDebouncedValue(state.sku, 300);

  const params: VariantListParams = {
    page: Math.max(0, state.page - 1),
    size: pageSize,
    q: q || undefined,
    sku: sku || undefined,
    productId: state.product ?? undefined,
    categoryId: state.category ?? undefined,
    status: state.status,
    sort: state.sort || undefined,
  };
  const hasFilters =
    state.q !== "" ||
    state.sku !== "" ||
    state.product !== null ||
    state.category !== null ||
    state.status.length > 0;

  const set = (patch: Partial<typeof state>) => void setState({ ...patch, page: 1 });
  return {
    state,
    params,
    hasFilters,
    set,
    setPage: (page: number) => void setState({ page }),
    setSort: (sort: string) => void setState({ sort: sort || null, page: 1 }),
    reset: () =>
      void setState({ q: null, sku: null, product: null, category: null, status: null, page: 1 }),
  };
}
