"use client";

import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-order";
import { ListFilterColumn } from "@/components/shared/ListToolbar";

import type { SalesOption } from "@/lib/references/sales-workload";
import type { useContractListFilters } from "./contract-list-filters";

const SEARCH = "Tìm…";
const EMPTY = "Không có lựa chọn";
const SCOPE = [
  { value: "responsible", label: RESPONSIBLE_TO_ME_LABELS.label },
  { value: "mine", label: "Của tôi" },
] as const;
const QUICK = [
  { value: "soon", label: "Sắp hết hạn ký (7 ngày)" },
  { value: "terms", label: "Chờ duyệt điều khoản" },
] as const;

/**
 * Các cột của bảng "Bộ lọc" (backoffice-erp-ui A4) thay hàng ô tick / ô chọn rời trên thanh: Sale phụ trách (chọn một —
 * BE `salesOwnerId`, loại trừ "Của tôi" như trước), Phạm vi (Khách tôi phụ trách, Của tôi), Cần chú ý (sắp hết hạn ký,
 * chờ duyệt điều khoản). Cùng khoá URL như cũ.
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
      {salesOptions.length > 0 && (
        <ListFilterColumn
          title="Sale phụ trách"
          searchPlaceholder={SEARCH}
          emptyText={EMPTY}
          options={salesOptions}
          isChecked={(id) => id === values.salesOwnerId}
          onSelect={(id) =>
            set({ salesOwnerId: id === values.salesOwnerId ? "" : id, mine: false })
          }
        />
      )}
      <ListFilterColumn
        title={RESPONSIBLE_TO_ME_LABELS.chip}
        searchPlaceholder={SEARCH}
        emptyText={EMPTY}
        options={SCOPE}
        isChecked={(v) => (v === "mine" ? values.mine : filters.responsibleToMe)}
        onSelect={(v) =>
          v === "mine"
            ? set({ mine: !values.mine, salesOwnerId: "" })
            : filters.setResponsibleToMe(!filters.responsibleToMe)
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
