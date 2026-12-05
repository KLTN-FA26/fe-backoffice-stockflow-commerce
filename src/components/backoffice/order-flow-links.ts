/**
 * Nút chuyển nhanh trên chi tiết đơn (WF-04 UX-Q3): từ trạng thái của nhiệm vụ / lô giao của đơn suy ra đích kế tiếp của từng
 * nhiệm vụ / lô. Hàm thuần — chỗ vẽ (`OrderFlowLinks`) chỉ lấy dữ liệu rồi gọi hàm này. Chỉ trả nút khi đích tồn tại và
 * người xem có quyền mở màn đó. UI-only — Backend phải re-check ở từng màn đích.
 */

import {
  ADMIN_ROUTES,
  FULFILLMENT_PACKAGE_PERMISSIONS,
  FULFILLMENT_PICK_PERMISSIONS,
  LOAD_PLAN_PERMISSIONS,
  ORDER_FLOW_LABELS as L,
  PACK_STATUS,
  PICK_STATUS,
  SHIPMENT_PERMISSIONS,
  WORKSPACE_PATHS,
} from "@/constants";
import { PACK_SHIPMENT_STATUS } from "@/constants/statuses";

import type { PermissionCode } from "@/lib/auth";
import type { FulfillmentTask } from "@/features/fulfillment/types";
import type { ShipmentRow } from "@/features/shipping/types";

export interface OrderFlowLink {
  key: string;
  label: string;
  href: string;
}

interface Input {
  tasks: readonly FulfillmentTask[];
  shipments: readonly ShipmentRow[];
  /** Lô chờ xuất mà BE còn xem là ứng viên lập kế hoạch (chưa nằm trong kế hoạch nào). */
  unplannedShipmentIds: ReadonlySet<string>;
  can: (code: PermissionCode) => boolean;
}

const workspaceHref = (task: FulfillmentTask, path: string): string | null =>
  task.warehouseCode ? ADMIN_ROUTES.warehouseMap.page(task.warehouseCode, path) : null;

/** Nhiều nhiệm vụ (mỗi đợt giao một nhiệm vụ) → nút kèm mã để phân biệt; một nhiệm vụ thì nhãn ngắn. */
function taskLinks(tasks: readonly FulfillmentTask[], can: Input["can"]): OrderFlowLink[] {
  const out: OrderFlowLink[] = [];
  const several = tasks.length > 1;
  for (const task of tasks) {
    const code = task.taskNumber ?? task.taskId;
    // Còn việc lấy hàng → nhiệm vụ lấy hàng; đã lấy xong mà chưa kiểm thùng xong → trạm kiểm thùng
    if (
      (task.pickStatus === PICK_STATUS.PENDING ||
        task.pickStatus === PICK_STATUS.PICKING ||
        task.pickStatus === PICK_STATUS.STAGED) &&
      can(FULFILLMENT_PICK_PERMISSIONS.viewPage)
    ) {
      const href = workspaceHref(task, WORKSPACE_PATHS.pickingTask(task.taskId));
      if (href) out.push({ key: `pick-${task.taskId}`, label: L.openPickTask(code), href });
    } else if (
      task.pickStatus === PICK_STATUS.PICKED &&
      (task.packStatus === PACK_STATUS.PENDING || task.packStatus === PACK_STATUS.IN_PROGRESS) &&
      can(FULFILLMENT_PACKAGE_PERMISSIONS.viewPage)
    ) {
      const href = workspaceHref(task, WORKSPACE_PATHS.packingTask(task.taskId));
      if (href)
        out.push({
          key: `carton-${task.taskId}`,
          label: several ? L.openCartonCheckOf(code) : L.openCartonCheck,
          href,
        });
    }
  }
  return out;
}

function shipmentLinks(input: Input): OrderFlowLink[] {
  const { shipments, unplannedShipmentIds, can } = input;
  const out: OrderFlowLink[] = [];
  const canOpen = can(SHIPMENT_PERMISSIONS.read);
  const canPlan = can(LOAD_PLAN_PERMISSIONS.create) && can(LOAD_PLAN_PERMISSIONS.read);
  for (const shipment of shipments) {
    if (shipment.status === PACK_SHIPMENT_STATUS.CANCELLED) continue;
    if (canOpen)
      out.push({
        key: `shipment-${shipment.shipmentId}`,
        label: L.openShipment(shipment.code),
        href: ADMIN_ROUTES.shipments.detail(shipment.shipmentId),
      });
    if (
      canPlan &&
      shipment.status === PACK_SHIPMENT_STATUS.READY_TO_DISPATCH &&
      unplannedShipmentIds.has(shipment.shipmentId)
    )
      out.push({
        key: `plan-${shipment.shipmentId}`,
        label: shipments.length > 1 ? L.planLoadOf(shipment.code) : L.planLoad,
        href: ADMIN_ROUTES.loadPlans.createFor(shipment.warehouseId, shipment.shipmentId),
      });
    // Kế hoạch xếp xe đang giữ kiện của lô (BE `loadPlanId` / `loadPlanCode`)
    if (can(LOAD_PLAN_PERMISSIONS.read) && shipment.loadPlanId)
      out.push({
        key: `plan-open-${shipment.loadPlanId}`,
        label: L.openLoadPlan(shipment.loadPlanCode ?? shipment.loadPlanId),
        href: ADMIN_ROUTES.loadPlans.detail(shipment.loadPlanId),
      });
    // Chuyến xe: SHIPMENT_PERMISSIONS.read cũng là quyền đọc chuyến (BE `DispatchController` GET)
    if (canOpen && shipment.loadId)
      out.push({
        key: `load-${shipment.loadId}`,
        label: L.openLoad(shipment.loadCode ?? shipment.loadId),
        href: ADMIN_ROUTES.loads.detail(shipment.loadId),
      });
  }
  return out;
}

export function buildOrderFlowLinks(input: Input): OrderFlowLink[] {
  const seen = new Set<string>();
  return [...taskLinks(input.tasks, input.can), ...shipmentLinks(input)].filter((link) => {
    if (seen.has(link.key)) return false;
    seen.add(link.key);
    return true;
  });
}

/** Đích của một đợt giao, theo thứ tự ưu tiên của nút chính: chuyến xe, rồi lô giao, rồi kế hoạch xếp xe. */
export type BatchFlowKind = "load" | "shipment" | "plan";

export interface BatchFlowLink extends OrderFlowLink {
  kind: BatchFlowKind;
}

const BATCH_KIND_ORDER: readonly BatchFlowKind[] = ["load", "shipment", "plan"];

/**
 * Liên kết của MỘT đợt giao: từ các lô giao của đợt (`ShipmentRow.deliveryBatchId`) lấy chuyến xe, lô giao, kế hoạch xếp xe
 * đang giữ kiện — cùng luật quyền với `buildOrderFlowLinks` (lô / chuyến cần `SHIPMENT_PERMISSIONS.read`, kế hoạch cần
 * `LOAD_PLAN_PERMISSIONS.read`; lô huỷ bị bỏ). Nút chính = phần tử đầu (chuyến xe, nếu chưa có thì lô giao, rồi kế hoạch),
 * phần còn lại vào ▾. Hàm thuần.
 */
export function buildBatchFlowLinks(
  shipments: readonly ShipmentRow[],
  can: Input["can"],
): BatchFlowLink[] {
  const canOpen = can(SHIPMENT_PERMISSIONS.read);
  const canPlan = can(LOAD_PLAN_PERMISSIONS.read);
  const out: BatchFlowLink[] = [];
  for (const shipment of shipments) {
    if (shipment.status === PACK_SHIPMENT_STATUS.CANCELLED) continue;
    if (canOpen && shipment.loadId)
      out.push({
        kind: "load",
        key: `load-${shipment.loadId}`,
        label: L.batchLoad(shipment.loadCode ?? shipment.loadId),
        href: ADMIN_ROUTES.loads.detail(shipment.loadId),
      });
    if (canOpen)
      out.push({
        kind: "shipment",
        key: `shipment-${shipment.shipmentId}`,
        label: L.batchShipment(shipment.code),
        href: ADMIN_ROUTES.shipments.detail(shipment.shipmentId),
      });
    if (canPlan && shipment.loadPlanId)
      out.push({
        kind: "plan",
        key: `plan-${shipment.loadPlanId}`,
        label: L.batchPlan(shipment.loadPlanCode ?? shipment.loadPlanId),
        href: ADMIN_ROUTES.loadPlans.detail(shipment.loadPlanId),
      });
  }
  const seen = new Set<string>();
  return BATCH_KIND_ORDER.flatMap((kind) => out.filter((link) => link.kind === kind)).filter(
    (link) => !seen.has(link.key) && !!seen.add(link.key),
  );
}

/** Liên kết chỉ thuộc về thẻ đợt (không đưa lên header): lô giao, chuyến xe, kế hoạch đang giữ kiện. */
export const isBatchLink = (link: OrderFlowLink): boolean =>
  /^(shipment|plan-open|load)-/.test(link.key);
