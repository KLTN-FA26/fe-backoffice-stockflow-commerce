/**
 * Shipping — thanh tiến trình của chuyến xe (SPEC 04/12/2026; XR-2 10/12/2026; P4): "Lên kế hoạch" → "Phân xe & tài xế" → "In
 * bộ chứng từ" → "Bàn giao" → "Đang giao" → "Kết quả giao" → "Về kho". Hàm thuần, đọc trạng thái chuyến + bộ chứng từ + mốc hành
 * trình + lô giao. "Đang giao" qua khi xe rời kho (mốc `DEPARTED`; chuyến cũ: mốc cũ "đang giao"); "Kết quả giao" qua khi không còn
 * lô chờ kết quả (BR-55); "Về kho" qua khi chuyến COMPLETED.
 *
 * Chuyến cũ còn LOADING: bước hiện tại là "In bộ chứng từ" (chưa in / đã đổi sau lần in) hoặc "Bàn giao" (đã in, còn khớp) — như
 * chuyến đã phân xe (SPEC §4.3). COMPLETED (đã về kho, BR-55) = đã qua hết. Chuyến đã huỷ: không có thanh.
 */

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import { isPackCurrent } from "./handover-pack";
import { departedAt, pendingShipments } from "./journey";

import type { Load } from "./types";

const S = UI_LABELS.shipping.pack.lifecycle;

/** Chỉ số các bước (cùng thứ tự `steps`). */
const STEP = {
  planned: 0,
  assigned: 1,
  pack: 2,
  handover: 3,
  delivering: 4,
  outcome: 5,
  returned: 6,
} as const;
const FINAL_SHIPMENT: readonly string[] = ["DELIVERED", "RETURNED", "CANCELLED"];

export interface LoadLifecycle {
  steps: readonly string[];
  /** Chỉ số bước hiện tại; bằng `steps.length` = đã qua hết. */
  current: number;
  /** Mốc thời gian của các bước ĐÃ QUA (cùng thứ tự `steps`). */
  notes: readonly (string | null)[];
}

type LifecycleLoad = Pick<
  Load,
  | "status"
  | "assignedAt"
  | "documentPack"
  | "dispatchedAt"
  | "trackingMilestones"
  | "shipments"
  | "completedAt"
>;

/** Mọi lô trên xe đã có kết quả cuối (đã giao / hàng hoàn / huỷ) — chuyến không còn việc nào. */
export function isLoadDone(load: Pick<Load, "shipments">): boolean {
  return (
    load.shipments.length > 0 && load.shipments.every((s) => FINAL_SHIPMENT.includes(s.status))
  );
}

/** Lúc xe lên đường: mốc `DEPARTED`; chuyến cũ (BE #569) — giờ bên vận chuyển báo "đang giao". */
function leftAt(load: Pick<Load, "trackingMilestones">): string | null {
  const legacy = load.trackingMilestones?.find((m) => m.milestone === "IN_TRANSIT");
  return departedAt(load) ?? legacy?.carrierReportedAt ?? legacy?.reportedAt ?? null;
}

export function loadLifecycle(load: LifecycleLoad): LoadLifecycle | null {
  const status = load.status;
  let current: number;
  if (status === LOAD_STATUS.PLANNED) current = STEP.assigned;
  else if (status === LOAD_STATUS.ASSIGNED || status === LOAD_STATUS.LOADING)
    current = isPackCurrent(load) ? STEP.handover : STEP.pack;
  else if (status === LOAD_STATUS.DISPATCHED)
    // Không còn lô chờ kết quả → chỉ còn "Về kho" (BR-55; chuyến cũ chưa có mốc nào cũng vậy — q3 P4)
    current =
      pendingShipments(load).length === 0
        ? STEP.returned
        : leftAt(load)
          ? STEP.outcome
          : STEP.delivering;
  else if (status === LOAD_STATUS.COMPLETED) current = S.steps.length;
  else return null;

  const at = (iso: string | null | undefined, index: number) =>
    iso && index < current ? formatDateTime(iso) : null;
  const notes = [
    null,
    at(load.assignedAt, STEP.assigned),
    at(load.documentPack?.printedAt, STEP.pack),
    at(load.dispatchedAt, STEP.handover),
    at(leftAt(load), STEP.delivering),
    null,
    at(load.completedAt, STEP.returned),
  ];
  return { steps: S.steps, current, notes };
}
