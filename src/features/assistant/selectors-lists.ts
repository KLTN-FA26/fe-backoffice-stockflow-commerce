/**
 * Lọc phía FE của hai trang danh sách trợ lý ("Cần thu", "Cần đôn đốc"). BE không có tham số lọc (contract §2.2, §3.3:
 * mỗi lệnh trả tối đa 50 dòng đã xếp theo mức ưu tiên), nên lọc chạy trên dữ liệu đã tải — đổi lọc không gọi lại API
 * (backoffice-erp-ui A5). So khớp chữ bỏ dấu (`textIncludes`). Hàm thuần, không React.
 */
import { textIncludes } from "@/lib/text-match";

import type { CollectionItem, FollowUpItem } from "./types";

const anyIncludes = (values: readonly (string | null | undefined)[], needle: string) =>
  !needle.trim() || values.some((value) => textIncludes(value, needle));

/** Lọc chọn nhiều: rỗng = không lọc; giá trị lạ (`null`) không khớp lựa chọn nào. */
const inSet = (value: string | null, selected: readonly string[]) =>
  selected.length === 0 || (value !== null && selected.includes(value));

export interface CollectionFilters {
  /** Tìm chính: hợp đồng, đơn, khách, người phụ trách, đợt. */
  q: string;
  contract: string;
  order: string;
  customer: string;
  salesperson: string;
  priority: readonly string[];
}

export function filterCollections(
  items: readonly CollectionItem[],
  filters: CollectionFilters,
): CollectionItem[] {
  return items.filter(
    (item) =>
      anyIncludes(
        [
          item.contractNumber,
          item.orderNumber,
          item.customer.name,
          item.salesperson?.name,
          item.label,
        ],
        filters.q,
      ) &&
      textIncludes(item.contractNumber, filters.contract) &&
      textIncludes(item.orderNumber, filters.order) &&
      textIncludes(item.customer.name, filters.customer) &&
      textIncludes(item.salesperson?.name, filters.salesperson) &&
      inSet(item.priority, filters.priority),
  );
}

export function hasCollectionFilters(filters: CollectionFilters): boolean {
  return (
    [filters.q, filters.contract, filters.order, filters.customer, filters.salesperson].some(
      (value) => value.trim() !== "",
    ) || filters.priority.length > 0
  );
}

export interface FollowUpFilters {
  /** Tìm chính: mã lệnh, kho in, đơn và khách bị ảnh hưởng. */
  q: string;
  code: string;
  warehouse: string;
  /** Đơn bị ảnh hưởng: mã đơn hoặc tên khách. */
  affects: string;
  reason: readonly string[];
}

const affectedTexts = (item: FollowUpItem) =>
  item.affects.flatMap((batch) => [batch.orderNumber, batch.customerName]);

export function filterFollowUps(
  items: readonly FollowUpItem[],
  filters: FollowUpFilters,
): FollowUpItem[] {
  return items.filter(
    (item) =>
      anyIncludes([item.code, item.warehouseCode, ...affectedTexts(item)], filters.q) &&
      textIncludes(item.code, filters.code) &&
      textIncludes(item.warehouseCode, filters.warehouse) &&
      anyIncludes(affectedTexts(item), filters.affects) &&
      inSet(item.reason, filters.reason),
  );
}

export function hasFollowUpFilters(filters: FollowUpFilters): boolean {
  return (
    [filters.q, filters.code, filters.warehouse, filters.affects].some(
      (value) => value.trim() !== "",
    ) || filters.reason.length > 0
  );
}
