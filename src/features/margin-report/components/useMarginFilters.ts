"use client";

import { parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { MARGIN_REPORT_BASES, PRICE_ZONES } from "@/constants/quote-costing";
import { STORAGE_KEYS } from "@/constants/storage-keys";
import { useFinancePeriod } from "@/hooks/use-finance-period";
import { usePagedList } from "@/hooks/use-paged-list";

import type { MarginReportBasis, PriceZone } from "@/constants/quote-costing";
import type { MarginFilter } from "../selectors";

const NO_SORT = new Set<string>();
const PARSERS = {
  basis: parseAsStringLiteral(MARGIN_REPORT_BASES),
  salesUserId: parseAsString,
  customerId: parseAsString,
  printProductTypeId: parseAsString,
  zone: parseAsStringLiteral(PRICE_ZONES),
  belowCostOnly: parseAsBoolean,
};

interface Patch {
  basis?: MarginReportBasis | null;
  salesUserId?: string | null;
  customerId?: string | null;
  printProductTypeId?: string | null;
  zone?: PriceZone | null;
  belowCostOnly?: boolean | null;
}

/**
 * Bộ lọc của báo cáo trên URL (nuqs) với ĐÚNG tên tham số BE, nên link gửi đồng nghiệp giữ nguyên. Kỳ dùng chung cách của
 * màn tài chính (mở ra là Tháng này); kỳ và `basis` (Báo giá đã gửi | Đơn đã chốt) không phải bộ lọc: "Bỏ bộ lọc" không
 * đụng tới. Đổi gì cũng về trang 1.
 */
export function useMarginFilters() {
  const paged = usePagedList(STORAGE_KEYS.adminMarginReportConfig, NO_SORT);
  const [q, setQ] = useQueryStates(PARSERS);
  const period = useFinancePeriod();
  const basis: MarginReportBasis = q.basis ?? "QUOTES";

  const filter: MarginFilter = {
    basis,
    from: period.period.range.from,
    to: period.period.range.to,
    salesUserId: q.salesUserId || undefined,
    customerId: q.customerId || undefined,
    printProductTypeId: q.printProductTypeId || undefined,
    zone: q.zone ?? undefined,
    belowCostOnly: q.belowCostOnly === true || undefined,
  };
  const set = (patch: Patch) => {
    void setQ(patch);
    paged.resetPage();
  };
  const hasFilters =
    !!q.salesUserId ||
    !!q.customerId ||
    !!q.printProductTypeId ||
    !!q.zone ||
    q.belowCostOnly === true;

  return {
    paged,
    filter,
    period,
    hasFilters,
    setBasis: (value: MarginReportBasis) => set({ basis: value === "QUOTES" ? null : value }),
    setSalesUserId: (value: string | null) => set({ salesUserId: value }),
    setCustomerId: (value: string) => set({ customerId: value || null }),
    setPrintProductTypeId: (value: string | null) => set({ printProductTypeId: value }),
    setZone: (value: PriceZone | null) => set({ zone: value }),
    setBelowCostOnly: (value: boolean) => set({ belowCostOnly: value ? true : null }),
    clear: () =>
      set({
        salesUserId: null,
        customerId: null,
        printProductTypeId: null,
        zone: null,
        belowCostOnly: null,
      }),
  };
}

export type MarginFilterState = ReturnType<typeof useMarginFilters>;
