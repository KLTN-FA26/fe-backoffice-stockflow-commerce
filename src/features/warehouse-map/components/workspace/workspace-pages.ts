import {
  Archive,
  Boxes,
  ClipboardCheck,
  Inbox,
  Lightbulb,
  List,
  Map as MapIcon,
  Move,
  ScanBarcode,
  PackageCheck,
  PackageSearch,
  Undo2,
} from "lucide-react";

import {
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  FULFILLMENT_PICKING_PERMISSIONS,
  GOODS_RECEIPT_PERMISSIONS,
  INVENTORY_ITEM_PERMISSIONS,
  INVENTORY_PERMISSIONS,
  PUT_BACK_LABELS,
  PUTAWAY_LABELS,
  PUTAWAY_TASK_PERMISSIONS,
  RECEIVING_LABELS,
  STOCK_PACKAGE_PERMISSIONS,
  UI_LABELS,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WORKSPACE_PATHS,
} from "@/constants";

import { CYCLE_COUNT_LABELS } from "@/constants/cycle-count";
import { CYCLE_COUNT_PERMISSIONS } from "@/constants/permissions";

import type { LucideIcon } from "lucide-react";
import type { PermissionCode } from "@/lib/auth";

const W = UI_LABELS.warehouseMap.workspace;

/** Một trang trong tab theo kho — nguồn chung của panel sidebar, breadcrumb và quyền thấy tab (spec 2026-11-22 §5.6). */
export interface WorkspacePage {
  /** Đoạn sau `/admin/warehouse-map/{prefix}` (`WORKSPACE_PATHS`); `""` là bản đồ. */
  path: string;
  group: "operations" | "stockControl" | "map";
  label: string;
  icon: LucideIcon;
  permission: PermissionCode;
  /** Trang nằm trong route group `(operations)` — chỉ mở ở kho được gán (docs 03/05/07/08/11/20). */
  assignedOnly: boolean;
}

/** Thứ tự = thứ tự hiện trên panel (Vận hành theo spec §5.6, rồi Bản đồ). Mỗi màn chuyển vào tab thêm một dòng. */
export const WORKSPACE_PAGES: readonly WorkspacePage[] = [
  {
    // Đầu luồng kho: nhận → cất → lấy → kiểm thùng. Docs 03 §2: NV kho kiểm đếm, quét thùng hàng hoàn, xác nhận
    // trong phạm vi kho được gán. Lập phiếu và tra cứu nhiều kho vẫn ở nhóm Nhập kho.
    path: WORKSPACE_PATHS.receiving,
    group: "operations",
    label: RECEIVING_LABELS.title,
    // Icon riêng: PackagePlus / PackageOpen đã dùng ở nhóm Nhập kho, sidebar thu gọn chỉ còn icon
    icon: Inbox,
    // Việc tại kho là kiểm đếm / xác nhận phiếu (BE `GoodsReceiptController` + `ReturnReceiptController`, resource
    // procurement-goods-receipts) → gate UPDATE. Người chỉ xem chứng từ (Kế toán giữ VIEW_PAGE + READ, không UPDATE —
    // HOP-DONG-API-1 §E1) đọc phiếu ở nhóm Nhập kho, không thấy tab "Kho". Quản lý / nhân viên kho giữ cả hai mã.
    // BE kiểm lại từng lệnh.
    permission: GOODS_RECEIPT_PERMISSIONS.update,
    assignedOnly: true,
  },
  {
    path: WORKSPACE_PATHS.putaway,
    group: "operations",
    label: PUTAWAY_LABELS.title,
    // Icon riêng: Kiểm thùng đã dùng PackageCheck, sidebar thu gọn chỉ còn icon
    icon: Archive,
    // BE `PutawayController`, resource warehouse-putaway-tasks (docs 05). Chuyến cất hàng (`putaway/trip`,
    // `putaway/trips/{id}`) là trang con của mục này, không có dòng riêng trên panel
    permission: PUTAWAY_TASK_PERMISSIONS.viewPage,
    assignedOnly: true,
  },
  {
    path: WORKSPACE_PATHS.picking,
    group: "operations",
    label: W.pages.picking,
    icon: PackageSearch,
    // BE fulfillment pick lists (docs 07) — NV kho lấy hàng, quản lý kho giao task
    permission: FULFILLMENT_PICK_PERMISSIONS.viewPage,
    assignedOnly: true,
  },
  {
    path: WORKSPACE_PATHS.packing,
    group: "operations",
    label: UI_LABELS.cartonCheck.navTitle,
    icon: PackageCheck,
    // BE fulfillment packages (docs 08) — trạm kiểm thùng
    permission: FULFILLMENT_PACKAGE_PERMISSIONS.viewPage,
    assignedOnly: true,
  },
  {
    path: WORKSPACE_PATHS.putBacks,
    group: "stockControl",
    label: PUT_BACK_LABELS.title,
    icon: Undo2,
    // BE `GET /fulfillment/put-backs` — fulfillment-picking:READ (resource không có VIEW_PAGE)
    permission: FULFILLMENT_PICKING_PERMISSIONS.read,
    assignedOnly: true,
  },
  {
    path: WORKSPACE_PATHS.moves,
    group: "stockControl",
    label: W.pages.moves,
    icon: Move,
    // BE StockOperationsController: POST /inventory/movements là inventory-stock-items:UPDATE (docs 11)
    permission: INVENTORY_PERMISSIONS.stockUpdate,
    assignedOnly: true,
  },
  {
    path: WORKSPACE_PATHS.cycleCounts,
    group: "stockControl",
    label: CYCLE_COUNT_LABELS.title,
    icon: ClipboardCheck,
    // BE CycleCountController: resource inventory-cycle-counts (NV kho đếm, quản lý kho duyệt / đếm lại)
    permission: CYCLE_COUNT_PERMISSIONS.viewPage,
    assignedOnly: true,
  },
  {
    // Tồn kho theo SKU của kho — cùng màn Tổng quan tồn kho, số chỉ của kho này (docs 20 §4.1)
    path: WORKSPACE_PATHS.stock,
    group: "stockControl",
    label: W.pages.stock,
    icon: Boxes,
    // BE InventoryItemController (inventory-inventory-items); số tồn: inventory-stock-items là DataScope.WAREHOUSE
    permission: INVENTORY_ITEM_PERMISSIONS.viewPage,
    assignedOnly: true,
  },
  {
    // Thùng hàng (LPN) của kho — cùng màn tra cứu thùng, chỉ thùng của kho này (docs 20 §4.1)
    path: WORKSPACE_PATHS.cartons,
    group: "stockControl",
    label: W.pages.cartons,
    icon: ScanBarcode,
    // BE StockPackageController (inventory-stock-packages), lọc theo kho của người xem (WarehouseScope)
    permission: STOCK_PACKAGE_PERMISSIONS.viewPage,
    assignedOnly: true,
  },
  {
    path: "",
    group: "map",
    label: W.pages.map,
    icon: MapIcon,
    // BE WarehouseLocationResourceDeclaration route `/admin/warehouse-map`
    permission: WAREHOUSE_LOCATION_PERMISSIONS.viewPage,
    assignedOnly: false,
  },
  {
    path: WORKSPACE_PATHS.locations,
    group: "map",
    label: W.pages.locations,
    icon: List,
    // Cùng nguồn layout với bản đồ (`GET /warehouses/{id}/layout`, warehouse-locations) — không giới hạn kho được gán
    // (06); hàng trong vị trí tự ẩn ở kho không được gán (inventory-stock-items là DataScope.WAREHOUSE)
    permission: WAREHOUSE_LOCATION_PERMISSIONS.viewPage,
    assignedOnly: false,
  },
  {
    path: WORKSPACE_PATHS.slotting,
    group: "map",
    label: W.pages.slotting,
    icon: Lightbulb,
    // Đọc bin gợi ý của nhiệm vụ cất hàng (`GET /putaway-tasks/{id}`) — nhiệm vụ cất hàng giới hạn theo kho (05)
    permission: PUTAWAY_TASK_PERMISSIONS.viewPage,
    assignedOnly: true,
  },
];

/** Thấy tab khi có quyền ít nhất một trang trong kho. */
export const WORKSPACE_PERMISSIONS: readonly PermissionCode[] = WORKSPACE_PAGES.map(
  (page) => page.permission,
);

/** Trang (dài nhất) khớp phần đường dẫn sau prefix — `["picking", "t-1"]` → trang `picking`. */
export function matchWorkspacePage(rest: readonly string[]): WorkspacePage | undefined {
  const path = rest.join("/");
  return [...WORKSPACE_PAGES]
    .filter((page) => page.path !== "" && (path === page.path || path.startsWith(`${page.path}/`)))
    .sort((a, b) => b.path.length - a.path.length)[0];
}
