/**
 * Shipping — "Việc tiếp theo" của chuyến xe (chủ chốt 04/12/2026, XR-2 10/12/2026: phân xe & tài xế thay đặt xe; mẫu
 * `features/order/next-step.ts`): ai làm bước kế tiếp và —
 * nếu người đang xem làm được — MỘT nút của bước đó. Hàm thuần: đọc chuyến + các thao tác được phép (`allowedLoadActions`, đã
 * tính quyền + trạng thái), không tự suy quyền. Người không làm được chỉ thấy đang chờ ai. Chuyến xong / huỷ → không có dải.
 * Chuyến COMPLETED (đã về kho) hết việc. UI-only — Backend phải re-check mọi lệnh (BR-14, BR-18, BR-23, BR-37, BR-49, BR-51, BR-55).
 */

import { ADMIN_ROUTES, LOAD_STATUS, UI_LABELS } from "@/constants";

import { isPackOutdated, packMissing, reprintCount, reprintHref } from "./handover-pack";
import { hasDeparted, pendingShipments } from "./journey";
import { hasLoadAction } from "./lifecycle";

import type { AllowedLoadAction } from "./lifecycle";
import type { PackMissing } from "./handover-pack";
import type { Load } from "./types";

const N = UI_LABELS.shipping.pack.nextStep;
const MISSING = UI_LABELS.shipping.pack.missing;

export type LoadNextStepActor = keyof typeof N.actors;
/** Hộp thoại / hành động mà nút của dải mở (cùng bộ với `LoadDialogKind` của màn chuyến). */
export type LoadStepDialog = "assign" | "reassign" | "handover" | "journey";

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
  | "documentPack"
  | "missingForPack"
  | "trackingMilestones"
>;

function missingText(missing: PackMissing, load: Pick<StepLoad, "shipments">): string {
  switch (missing) {
    case "notAssigned":
      return MISSING.notAssigned;
    case "driverNotEligible":
      return MISSING.driverNotEligible;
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
    // BR-23 / BR-49: chưa có xe / tài xế, hoặc tài xế không còn hợp lệ → đổi xe / tài xế (chuyến ASSIGNED; LOADING cũ không đổi được)
    if (
      (item === "notAssigned" || item === "driverNotEligible") &&
      hasLoadAction(actions, "reassign")
    )
      return { kind: "dialog", dialog: "reassign", label: N.reassign };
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
        action: hasLoadAction(actions, "assign")
          ? { kind: "dialog", dialog: "assign", label: N.planned.button }
          : null,
      };
    case LOAD_STATUS.ASSIGNED:
    case LOAD_STATUS.LOADING:
      return assignedStep(load, actions);
    case LOAD_STATUS.DISPATCHED:
      return dispatchedStep(load, actions);
    default:
      return null;
  }
}

function assignedStep(load: StepLoad, actions: readonly AllowedLoadAction[]): LoadNextStep {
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

/**
 * Chuyến đang giao (hợp đồng P4): tài xế bấm "Rời kho" → điều phối ghi kết quả từng lô → tài xế bấm "Về kho" khi không còn lô chờ
 * kết quả (BR-55). Bước của tài xế: người có quyền nhập thay (GT-16) thấy nút "Nhập thay mốc". Chuyến cũ đã có mốc cũ "đang giao"
 * coi như đã lên đường.
 */
function dispatchedStep(load: StepLoad, actions: readonly AllowedLoadAction[]): LoadNextStep {
  const onBehalf = (label: string): LoadNextStepAction | null =>
    hasLoadAction(actions, "recordMilestone") ? { kind: "dialog", dialog: "journey", label } : null;
  const waiting = pendingShipments(load)[0];
  if (!waiting)
    return { actor: "driver", text: N.returned.text, action: onBehalf(N.returned.button) };
  const legacyLeft = load.trackingMilestones?.some((m) => m.milestone === "IN_TRANSIT");
  if (!hasDeparted(load) && !legacyLeft)
    return { actor: "driver", text: N.departed.text, action: onBehalf(N.departed.button) };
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
