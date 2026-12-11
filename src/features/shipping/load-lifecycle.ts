/**
 * Shipping — thanh tiến trình của chuyến xe (SPEC 04/12/2026; XR-2 10/12/2026): "Lên kế hoạch" → "Phân xe & tài xế" → "In bộ
 * chứng từ" → "Bàn giao" → "Đang giao" → "Kết quả giao". Hàm thuần, đọc trạng thái chuyến + bộ chứng từ + mốc hành trình + lô giao.
 *
 * Chuyến cũ còn LOADING: bước hiện tại là "In bộ chứng từ" (chưa in / đã đổi sau lần in) hoặc "Bàn giao" (đã in, còn khớp) — như
 * chuyến đã phân xe (SPEC §4.3). COMPLETED (đã về kho, BR-55) = đã qua hết. Chuyến đã huỷ: không có thanh.
 */

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";

import { isPackCurrent } from "./handover-pack";

import type { Load } from "./types";

const S = UI_LABELS.shipping.pack.lifecycle;

/** Chỉ số các bước (cùng thứ tự `steps`). */
const STEP = { planned: 0, assigned: 1, pack: 2, handover: 3, delivering: 4, outcome: 5 } as const;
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
  "status" | "assignedAt" | "documentPack" | "dispatchedAt" | "trackingMilestones" | "shipments"
>;

/** Mọi lô trên xe đã có kết quả cuối (đã giao / hàng hoàn / huỷ) — chuyến không còn việc nào. */
export function isLoadDone(load: Pick<Load, "shipments">): boolean {
  return (
    load.shipments.length > 0 && load.shipments.every((s) => FINAL_SHIPMENT.includes(s.status))
  );
}

function inTransitAt(load: Pick<Load, "trackingMilestones">): string | null {
  return load.trackingMilestones?.find((m) => m.milestone === "IN_TRANSIT")?.reportedAt ?? null;
}

export function loadLifecycle(load: LifecycleLoad): LoadLifecycle | null {
  const status = load.status;
  let current: number;
  if (status === LOAD_STATUS.PLANNED) current = STEP.assigned;
  else if (status === LOAD_STATUS.ASSIGNED || status === LOAD_STATUS.LOADING)
    current = isPackCurrent(load) ? STEP.handover : STEP.pack;
  else if (status === LOAD_STATUS.DISPATCHED)
    current = isLoadDone(load)
      ? S.steps.length
      : inTransitAt(load)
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
    at(inTransitAt(load), STEP.delivering),
    null,
  ];
  return { steps: S.steps, current, notes };
}
