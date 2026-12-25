"use client";

import { ListFilterColumn } from "@/components/shared/ListToolbar";

import type { SalesOption } from "@/lib/references/sales-workload";
import type { useContractListFilters } from "./contract-list-filters";

const SEARCH = "Tìm…";
const EMPTY = "Không có lựa chọn";
const MINE = { value: "mine", label: "Của tôi" };
const QUICK = [
  { value: "soon", label: "Sắp hết hạn ký (7 ngày)" },
  { value: "terms", label: "Chờ duyệt điều khoản" },
] as const;

/**
 * Các cột của bảng "Bộ lọc" (backoffice-erp-ui A4) thay hàng ô tick / ô chọn rời trên thanh: Sale phụ trách (chọn một:
 * "Của tôi" hoặc một Sale, BE `mine` / `salesOwnerId` loại trừ nhau), Cần chú ý (sắp hết hạn ký, chờ duyệt điều khoản).
 * "Khách của tôi" là công tắc trên thanh. Cùng khoá URL như cũ.
 */
export function ContractListFacets({
  filters,
  sales,
}: {
  filters: ReturnType<typeof useContractListFilters>;
  sales: { options: readonly SalesOption[] | null | undefined };
}) {
  const { values, set } = filters;
  const salesOptions = (sales.options ?? []).map((s) => ({ value: s.userId, label: s.name }));
  return (
    <>
      <ListFilterColumn
        title="Sale phụ trách"
        searchPlaceholder={SEARCH}
        emptyText={EMPTY}
        options={[MINE, ...salesOptions]}
        isChecked={(v) => (v === MINE.value ? values.mine : v === values.salesOwnerId)}
        onSelect={(v) =>
          v === MINE.value
            ? set({ mine: !values.mine, salesOwnerId: "" })
            : set({ salesOwnerId: v === values.salesOwnerId ? "" : v, mine: false })
        }
      />
      <ListFilterColumn
        title="Cần chú ý"
        searchPlaceholder={SEARCH}
        emptyText={EMPTY}
        options={QUICK}
        isChecked={(v) => (v === "soon" ? !!values.signByBefore : values.termsReview === "PENDING")}
        onSelect={(v) =>
          v === "soon"
            ? set({ signByBefore: values.signByBefore ? "" : filters.soonDate })
            : set({ termsReview: values.termsReview === "PENDING" ? "" : "PENDING" })
        }
      />
    </>
  );
}
