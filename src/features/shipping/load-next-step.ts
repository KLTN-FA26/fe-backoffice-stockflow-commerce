/**
 * Shipping — "Việc tiếp theo" của chuyến xe (chủ chốt 04/12/2026; mẫu `features/order/next-step.ts`): ai làm bước kế tiếp và —
 * nếu người đang xem làm được — MỘT nút của bước đó. Hàm thuần: đọc chuyến + các thao tác được phép (`allowedLoadActions`, đã
 * tính quyền + trạng thái), không tự suy quyền. Người không làm được chỉ thấy đang chờ ai. Chuyến xong / huỷ → không có dải.
 * UI-only — Backend phải re-check mọi lệnh (BR-14, BR-18, BR-36, BR-37).
 */

import { ADMIN_ROUTES, LOAD_STATUS, UI_LABELS } from "@/constants";

import { isLoadDone } from "./load-lifecycle";
import { isPackOutdated, packMissing, reprintCount, reprintHref } from "./handover-pack";
import { hasLoadAction } from "./lifecycle";

import type { AllowedLoadAction } from "./lifecycle";
import type { PackMissing } from "./handover-pack";
import type { Load } from "./types";

const N = UI_LABELS.shipping.pack.nextStep;
const MISSING = UI_LABELS.shipping.pack.missing;

export type LoadNextStepActor = keyof typeof N.actors;
/** Hộp thoại / hành động mà nút của dải mở (cùng bộ với `LoadDialogKind` của màn chuyến). */
export type LoadStepDialog = "book" | "driver" | "waybill" | "handover" | "milestone";

export type LoadNextStepAction =
  | { kind: "dialog"; dialog: LoadStepDialog; label: string; disabledReason?: string }
  | { kind: "print-pack"; label: string }
  | { kind: "link"; href: string; label: string };

export interface LoadNextStep {
  actor: LoadNextStepActor;
  text: string;
  action: LoadNextStepAction | null;
}

type StepLoad = Pick<
  Load,
  | "status"
  | "shipments"
  | "driverName"
  | "vehiclePlate"
  | "waybillNo"
  | "documentPack"
  | "missingForPack"
  | "trackingMilestones"
>;

function missingText(missing: PackMissing, load: Pick<StepLoad, "shipments">): string {
  switch (missing) {
    case "driver":
      return MISSING.driver;
    case "plate":
      return MISSING.plate;
    case "waybill":
      return MISSING.waybill;
    case "reprint": {
      const count = reprintCount(load);
      return count > 0 ? MISSING.reprint(count) : MISSING.reprintUnknown;
    }
  }
}

/** Việc sửa thiếu sót đầu tiên mà người xem làm được; thiếu sót còn lại chỉ nêu trong câu. */
function fixAction(
  missing: readonly PackMissing[],
  load: StepLoad,
  actions: readonly AllowedLoadAction[],
): LoadNextStepAction | null {
  for (const item of missing) {
    if (item === "driver" && hasLoadAction(actions, "recordDriver"))
      return { kind: "dialog", dialog: "driver", label: N.enterDriver };
    // Biển số sửa ở hộp thoại đặt xe ("Sửa thông tin đặt xe")
    if (item === "plate" && hasLoadAction(actions, "book"))
      return { kind: "dialog", dialog: "book", label: N.enterPlate };
    if (item === "waybill" && hasLoadAction(actions, "recordWaybill"))
      return { kind: "dialog", dialog: "waybill", label: N.enterWaybill };
    if (item === "reprint") {
      // Trang chuyến không có phiên bản thùng để in lại → trạm đóng gói của đơn (như dòng "In lại" ở bảng kiện)
      const task = load.shipments.find(
        (shipment) => shipment.taskId && shipment.packages.some((parcel) => parcel.needsReprint),
      )?.taskId;
      if (task && hasLoadAction(actions, "printPack"))
        return { kind: "link", href: reprintHref(task), label: N.reprintLabels };
    }
  }
  return null;
}

export function loadNextStep(
  load: StepLoad,
  actions: readonly AllowedLoadAction[],
): LoadNextStep | null {
  switch (load.status) {
    case LOAD_STATUS.PLANNED:
      return {
        actor: "coordinator",
        text: N.planned.text,
        action: hasLoadAction(actions, "book")
          ? { kind: "dialog", dialog: "book", label: N.planned.button }
          : null,
      };
    case LOAD_STATUS.VEHICLE_BOOKED:
    case LOAD_STATUS.LOADING:
      return bookedStep(load, actions);
    case LOAD_STATUS.DISPATCHED:
      return dispatchedStep(load, actions);
    default:
      return null;
  }
}

function bookedStep(load: StepLoad, actions: readonly AllowedLoadAction[]): LoadNextStep {
  const missing = packMissing(load);
  if (missing.length > 0)
    return {
      actor: "warehouse",
      text: N.missing(missing.map((item) => missingText(item, load))),
      action: fixAction(missing, load, actions),
    };
  const canPrint = hasLoadAction(actions, "printPack");
  if (!load.documentPack)
    return {
      actor: "warehouse",
      text: N.printPack.text,
      action: canPrint ? { kind: "print-pack", label: N.printPack.button } : null,
    };
  if (isPackOutdated(load))
    return {
      actor: "warehouse",
      text: N.reprintPack.text,
      action: canPrint ? { kind: "print-pack", label: N.reprintPack.button } : null,
    };
  const handover = hasLoadAction(actions, "handover");
  return {
    actor: "warehouse",
    text: N.confirm.text,
    action: handover
      ? {
          kind: "dialog",
          dialog: "handover",
          label: N.confirm.button,
          disabledReason: handover.disabledReason,
        }
      : null,
  };
}

function dispatchedStep(
  load: StepLoad,
  actions: readonly AllowedLoadAction[],
): LoadNextStep | null {
  if (isLoadDone(load)) return null;
  const inTransit = load.trackingMilestones?.some((m) => m.milestone === "IN_TRANSIT");
  if (!inTransit)
    return {
      actor: "manager",
      text: N.milestone.text,
      action: hasLoadAction(actions, "recordMilestone")
        ? { kind: "dialog", dialog: "milestone", label: N.milestone.button }
        : null,
    };
  const waiting = load.shipments.find((shipment) => shipment.status === "HANDED_OVER");
  if (!waiting) return null;
  return {
    actor: "coordinator",
    text: N.outcome.text,
    action: hasLoadAction(actions, "recordOutcome")
      ? {
          kind: "link",
          href: ADMIN_ROUTES.shipments.detail(waiting.shipmentId),
          label: N.outcome.button,
        }
      : null,
  };
}
