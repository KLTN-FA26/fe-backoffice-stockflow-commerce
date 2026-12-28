"use client";

import {
  createParser,
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";

import { CUSTOMER_SKU_LIST_PARAMS, CUSTOMER_SKU_STATUSES } from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import type { CustomerSkuListParams } from "../../types";

const DEBOUNCE_MS = 300;

/** `YYYY-MM-DD` có thật trên lịch; link gõ sai ngày thì coi như không lọc thay vì để máy chủ trả 400. */
const parseAsDay = createParser({
  parse: (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const day = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value) ? value : null;
  },
  serialize: (value: string) => value,
});

const TEXT = parseAsString.withDefault("");
const PARSERS = {
  q: TEXT,
  sku: TEXT,
  name: TEXT,
  customerId: TEXT,
  productId: TEXT,
  product: TEXT,
  sourceSku: TEXT,
  status: parseAsArrayOf(parseAsStringLiteral(CUSTOMER_SKU_STATUSES)).withDefault([]),
  createdFrom: parseAsDay.withDefault(""),
  createdTo: parseAsDay.withDefault(""),
  page: parseAsInteger.withDefault(1),
  sort: TEXT,
};

/**
 * Lọc danh sách SKU khách — toàn bộ trên URL (nuqs), mỗi lọc một khoá riêng và một tham số BE
 * (`GET /customer-skus/listing`); chữ gõ chờ 300 ms. Đổi lọc → về trang 1.
 */
export function useCustomerSkuFilters(pageSize: number) {
  const [state, setState] = useQueryStates(PARSERS, { urlKeys: CUSTOMER_SKU_LIST_PARAMS });
  const { page, sort, ...filters } = state;
  // Chuỗi thay vì object: giá trị chờ chỉ đổi khi chữ thật sự đổi, không theo mỗi lần vẽ lại
  const typed = [state.q, state.sku, state.name, state.product, state.sourceSku];
  const [q, sku, name, product, sourceSku] = useDebouncedValue(
    typed.map((text) => text.trim()).join("\n"),
    DEBOUNCE_MS,
  ).split("\n");

  const params: CustomerSkuListParams = {
    page: Math.max(0, page - 1),
    size: pageSize,
    q,
    sku,
    name,
    product,
    sourceSku,
    customerId: state.customerId,
    productId: state.productId,
    status: state.status,
    createdFrom: state.createdFrom,
    createdTo: state.createdTo,
    sort,
  };

  return {
    state,
    params,
    hasFilters: Object.values(filters).some((value) => value.length > 0),
    set: (patch: Partial<typeof filters>) => void setState({ ...patch, page: 1 }),
    setPage: (next: number) => void setState({ page: next }),
    setSort: (next: string) => void setState({ sort: next, page: 1 }),
    /** Bỏ mọi lọc, giữ thứ tự sắp xếp. */
    reset: () => void setState({ ...EMPTY, page: 1 }),
  };
}

const EMPTY = {
  q: null,
  sku: null,
  name: null,
  customerId: null,
  productId: null,
  product: null,
  sourceSku: null,
  status: null,
  createdFrom: null,
  createdTo: null,
} as const;

export type CustomerSkuFilters = ReturnType<typeof useCustomerSkuFilters>;
