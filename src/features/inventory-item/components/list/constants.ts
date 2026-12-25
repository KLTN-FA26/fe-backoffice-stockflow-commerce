import { INVENTORY_ITEM_COLUMNS, PAGE_SIZE, UI_LABELS } from "@/constants";

const L = UI_LABELS.inventoryItem;

/** Sở thích hiển thị của page (localStorage qua usePageConfig) — filter/search/page nằm trên URL. */
export interface InventoryItemPageConfig {
  visibleColumns: string[];
  pageSize: number;
}

const C = INVENTORY_ITEM_COLUMNS;
/** Mọi cột bật / tắt được (thứ tự = thứ tự trên bảng). */
export const ALL_COLUMNS: string[] = Object.values(C);
/** Ẩn sẵn cho bảng vừa màn 1440 (giữ / phân bổ, lô, lần di chuyển cuối xem ở trang SKU) — bật lại ở "Chọn cột hiển thị". */
const HIDDEN_BY_DEFAULT: string[] = [C.HELD, C.LOTS, C.LAST_MOVEMENT, C.UOM, C.BARCODE];
/** Mặc định: SKU, khách và các số tồn (BE #555). */
export const DEFAULT_COLUMNS: string[] = ALL_COLUMNS.filter(
  (column) => !HIDDEN_BY_DEFAULT.includes(column),
);
export const isDefaultColumns = (visible: readonly string[]) =>
  visible.length === DEFAULT_COLUMNS.length &&
  DEFAULT_COLUMNS.every((column) => visible.includes(column));
/** SKU là cột định danh + link vào chi tiết — không cho ẩn. */
export const LOCKED_COLUMNS: string[] = [INVENTORY_ITEM_COLUMNS.SKU];

export const PAGE_SIZE_OPTIONS: number[] = [PAGE_SIZE.sm, PAGE_SIZE.md, PAGE_SIZE.lg, PAGE_SIZE.xl];

export const DEFAULT_CONFIG: InventoryItemPageConfig = {
  visibleColumns: DEFAULT_COLUMNS,
  pageSize: PAGE_SIZE.md,
};

const F = L.field;

/** Tiêu đề cột — dùng chung cho bảng, popover ẩn/hiện cột và thanh Cấu hình. */
export const COLUMN_LABELS: Record<string, string> = {
  [C.SKU]: F.sku,
  [C.CUSTOMER]: F.customer,
  [C.ON_HAND]: F.onHand,
  [C.AVAILABLE]: F.available,
  [C.ATP]: F.atp,
  [C.HELD]: F.held,
  [C.BY_STATUS]: F.byStatus,
  [C.WAREHOUSES]: F.warehouses,
  [C.LOTS]: F.lots,
  [C.LAST_MOVEMENT]: F.lastMovementAt,
  [C.UOM]: F.unitOfMeasure,
  [C.BARCODE]: F.barcode,
};

/** Lọc trên header cột (backoffice-erp-ui A5) — khoá URL riêng, không ghi đè ô tìm chính `q`. */
export const COLUMN_FILTER_KEYS = { sku: "itemSku", barcode: "itemBarcode" } as const;

export const COLUMN_FILTER_COPY = {
  skuLabel: F.sku,
  skuPlaceholder: `Tìm theo ${F.sku}…`,
  barcodeLabel: F.barcode.toLowerCase(),
  barcodePlaceholder: `Tìm theo ${F.barcode.toLowerCase()}…`,
} as const;

/** BE search quét SKU và mã vạch. */
export const SEARCH_SCOPE_LABEL = `${F.sku}, ${F.barcode.toLowerCase()}`;

/** Trang không dùng bộ lọc trạng thái (BE có `inStock` / `hasHeld` nhưng chưa đưa lên màn này). */
export const NO_FILTERS: readonly string[] = [];

export function mergeStoredConfig(
  stored: Partial<InventoryItemPageConfig>,
  fallback: InventoryItemPageConfig,
): InventoryItemPageConfig {
  const visible = (stored.visibleColumns ?? []).filter((c) => ALL_COLUMNS.includes(c));
  const withLocked = [...new Set([...LOCKED_COLUMNS, ...visible])];
  return {
    visibleColumns: visible.length ? withLocked : fallback.visibleColumns,
    pageSize:
      stored.pageSize && PAGE_SIZE_OPTIONS.includes(stored.pageSize)
        ? stored.pageSize
        : fallback.pageSize,
  };
}
