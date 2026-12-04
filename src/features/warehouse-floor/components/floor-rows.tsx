import { ADMIN_ROUTES, ORDER_HOLD_REASON_LABELS, WORKSPACE_PATHS } from "@/constants";
import { WAREHOUSE_FLOOR_LABELS as L, floorEnumLabel } from "@/constants/warehouse-floor";

import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { ToneDot } from "@/components/shared/column-helpers";

import { SegmentBar } from "./charts/MiniCharts";

import { dueState, isCountUrgent, isOnHold, isPickUrgent, isProductionUrgent } from "../selectors";

import type { FloorRow } from "./FloorSectionCard";
import type { WarehouseFloor } from "../types";

/** Đường dẫn màn chi tiết trong tab Kho của kho đang xem (`warehouse.code` = prefix). */
export function floorPath(floor: WarehouseFloor, path: string): string {
  return ADMIN_ROUTES.warehouseMap.page(floor.warehouse.code, path);
}

function holdLabel(reason: string | undefined): string {
  const labels: Readonly<Record<string, string>> = ORDER_HOLD_REASON_LABELS;
  return reason ? (labels[reason] ?? reason) : floorEnumLabel("ON_HOLD");
}

const join = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Mã chứng từ hiện mono (design-tokens: mã định danh dùng JetBrains Mono). */
const codes = (...parts: (string | undefined)[]) => (
  <span className="font-mono">{join(...parts)}</span>
);

/** dd/MM khi cùng năm với ngày làm việc — bỏ năm lặp lại cho dòng gọn trên tablet. */
function dayOf(floor: WarehouseFloor) {
  const year = floor.businessDate.slice(0, 4);
  return (iso: string) => (iso.startsWith(year) ? formatDate(iso).slice(0, 5) : formatDate(iso));
}

export function pickRows(floor: WarehouseFloor): FloorRow[] {
  return (floor.myPickTasks?.items ?? []).map((task) => {
    const due = dueState(task.windowEnd, floor.businessDate);
    const day = dayOf(floor);
    const window =
      task.windowStart && task.windowEnd
        ? task.windowStart === task.windowEnd
          ? L.pick.deadline(day(task.windowEnd))
          : L.pick.window(day(task.windowStart), day(task.windowEnd))
        : undefined;
    return {
      key: task.taskId,
      href: floorPath(floor, WORKSPACE_PATHS.pickingTask(task.taskId)),
      urgent: isPickUrgent(task, floor.businessDate),
      title: codes(task.taskNumber, task.orderNumber),
      meta: isOnHold(task)
        ? L.pick.onHold(holdLabel(task.holdReason))
        : join(
            floorEnumLabel(task.status),
            L.pick.progress(task.pickedCartons, task.cartons),
            task.shortCartons > 0 && L.pick.short(task.shortCartons),
            task.batchSeq !== undefined && L.pick.batch(task.batchSeq),
            window,
            task.stagingLocationCode && L.pick.staging(task.stagingLocationCode),
          ),
      extra: isOnHold(task) ? undefined : (
        <SegmentBar picked={task.pickedCartons} short={task.shortCartons} total={task.cartons} />
      ),
      aside: isOnHold(task) ? (
        <ToneDot tone="warning" label={floorEnumLabel("ON_HOLD")} />
      ) : due ? (
        <ToneDot tone="danger" label={due === "late" ? L.due.late : L.due.today} />
      ) : undefined,
    };
  });
}

export function cycleCountRows(floor: WarehouseFloor): FloorRow[] {
  const day = dayOf(floor);
  return (floor.myCycleCounts?.items ?? []).map((count) => {
    const due = dueState(count.plannedDate, floor.businessDate);
    return {
      key: count.countId,
      href: floorPath(floor, WORKSPACE_PATHS.cycleCount(count.countId)),
      urgent: isCountUrgent(count.plannedDate, floor.businessDate),
      title: codes(count.countNumber),
      // Kiểm mù: chỉ tiến độ đếm của mình, không bao giờ có số sổ sách
      meta: join(
        count.blind && L.count.blind,
        floorEnumLabel(count.status),
        count.plannedDate && L.count.planned(day(count.plannedDate)),
        count.cartons !== undefined && L.count.progress(count.countedCartons ?? 0, count.cartons),
      ),
      aside: due ? (
        <ToneDot tone="danger" label={due === "late" ? L.due.late : L.due.today} />
      ) : undefined,
    };
  });
}

export function putawayRows(floor: WarehouseFloor): FloorRow[] {
  return (floor.putawayWaiting?.items ?? []).map((task) => ({
    key: task.taskId,
    href: floorPath(floor, WORKSPACE_PATHS.putawayTask(task.taskId)),
    title: <span className="font-mono">{task.lpn}</span>,
    meta: join(
      task.sku,
      task.units !== undefined && L.putaway.units(formatNumber(task.units)),
      task.sourceLocationCode,
      task.source && floorEnumLabel(task.source),
    ),
  }));
}

export function packingRows(floor: WarehouseFloor): FloorRow[] {
  return (floor.packingQueue?.items ?? []).map((task) => ({
    key: task.taskId,
    href: floorPath(floor, WORKSPACE_PATHS.packingTask(task.taskId)),
    title: codes(task.taskNumber, task.orderNumber),
    meta: join(
      L.cartons(task.cartons),
      task.pickerName,
      task.startedByName && L.packing.byOther(task.startedByName),
    ),
    aside: <ToneDot tone="info" label={floorEnumLabel(task.status)} />,
  }));
}

export function putBackRows(floor: WarehouseFloor): FloorRow[] {
  return (floor.putBacks?.items ?? []).map((line) => ({
    key: line.pickLineId,
    href: floorPath(floor, WORKSPACE_PATHS.putBacks),
    title: <span className="font-mono">{line.lpn ?? line.sku}</span>,
    meta: join(line.taskNumber, line.orderNumber, line.fromLocationCode),
    aside: line.toQuarantine ? (
      <ToneDot tone="warning" label={L.putBack.toQuarantine} />
    ) : undefined,
  }));
}

export function receiptRows(floor: WarehouseFloor): FloorRow[] {
  return (floor.receiptsInProgress?.items ?? []).map((receipt) => ({
    key: receipt.receiptId,
    href: floorPath(
      floor,
      receipt.receiptType === "RETURN"
        ? WORKSPACE_PATHS.receivingReturn(receipt.receiptId)
        : WORKSPACE_PATHS.receivingReceipt(receipt.receiptId),
    ),
    title: codes(receipt.number),
    meta: join(floorEnumLabel(receipt.receiptType), receipt.productionOrderCode),
    aside: <ToneDot tone="info" label={floorEnumLabel(receipt.status)} />,
  }));
}

export function loadRows(floor: WarehouseFloor): FloorRow[] {
  return (floor.loadsToLoad?.items ?? []).map((load) => ({
    key: load.loadId,
    href: ADMIN_ROUTES.loads.detail(load.loadId),
    title: codes(load.code, load.vehiclePlate),
    meta: join(load.carrierName, L.load.meta(load.shipments ?? 0, load.cartons ?? 0)),
    aside: (
      <ToneDot
        tone={load.status === "LOADING" ? "warning" : "info"}
        label={floorEnumLabel(load.status)}
      />
    ),
  }));
}

/** Không có link: nhân viên kho không có quyền xem đơn sản xuất (BE không trả tên nhà sản xuất). */
export function productionRows(floor: WarehouseFloor): FloorRow[] {
  return (floor.incomingProduction?.items ?? []).map((item) => {
    const urgent = isProductionUrgent(item);
    // Nhà sản xuất trễ: mốc trễ là ngày họ hẹn xong (đã qua), không phải ngày cần hàng (có thể còn ở tương lai)
    const promised = item.reason === "PRODUCER_OVERDUE" ? item.expectedCompletionDate : undefined;
    const day = dayOf(floor);
    return {
      key: item.productionOrderId,
      urgent,
      title: codes(item.code, item.salesOrderNumber),
      meta: join(
        item.needByDate && L.production.needBy(day(item.needByDate)),
        promised && L.production.promised(day(promised)),
        item.cartons !== undefined &&
          L.production.received(item.receivedCartons ?? 0, item.cartons),
      ),
      // Thanh thùng đã về kho — kho cần biết còn bao nhiêu sắp về để chuẩn bị chỗ nhận
      extra:
        item.cartons !== undefined ? (
          <SegmentBar
            picked={item.receivedCartons ?? 0}
            short={0}
            total={item.cartons}
            label={L.production.received(item.receivedCartons ?? 0, item.cartons)}
          />
        ) : undefined,
      aside: (
        <ToneDot
          tone={urgent ? "danger" : "warning"}
          label={join(
            floorEnumLabel(item.reason),
            urgent && item.daysLate ? L.production.daysLate(item.daysLate) : undefined,
          )}
        />
      ),
    };
  });
}
