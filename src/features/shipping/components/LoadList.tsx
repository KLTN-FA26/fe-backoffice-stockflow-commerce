"use client";

import { SHIPMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useCan } from "@/lib/auth";

import { buildLoadColumns } from "./list/columns";
import { LOAD_COLUMN_KEYS, LOAD_COLUMNS_STORAGE_KEY, LOAD_LOCKED_COLUMNS } from "./list/constants";
import { LoadFilters } from "./list/LoadFilters";
import { LoadListBody } from "./list/LoadListBody";
import { useLoadListState } from "./list/useLoadListState";
import { ShippingPermissionGate } from "./ShippingPermissionGate";

const L = UI_LABELS.shipping;

function LoadListContent() {
  const canRead = useCan(SHIPMENT_PERMISSIONS.read);
  const s = useLoadListState(canRead);
  const columnState = useColumnVisibility(LOAD_COLUMNS_STORAGE_KEY, LOAD_COLUMN_KEYS, {
    locked: LOAD_LOCKED_COLUMNS,
  });
  const columns = buildLoadColumns().filter((column) =>
    columnState.visible.some((key) => key === column.key),
  );

  return (
    // Giao diện kiểu Vercel như danh sách sản phẩm (globals.css `.surface-soft`): không tiêu đề hiển
    // thị — breadcrumb là tên trang. Không còn "Đặt xe hàng loạt từ file" (XR-2, 10/12/2026).
    <div className="surface-soft">
      <h1 className="sr-only">{L.loads.title}</h1>
      {canRead && <LoadFilters s={s} columns={columnState} />}
      <LoadListBody s={s} columns={columns} />
    </div>
  );
}

/** Danh sách chuyến xe: mỗi chuyến là một xe của kế hoạch xếp xe; phân xe & tài xế của kho rồi bàn giao (docs 09 §4.2). */
export function LoadList() {
  return (
    <ShippingPermissionGate permissions={[SHIPMENT_PERMISSIONS.viewPage]} variant="list">
      <LoadListContent />
    </ShippingPermissionGate>
  );
}
