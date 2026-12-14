"use client";

import { LOAD_STATUS } from "@/constants";

import { AssignmentDialog } from "../assignment/AssignmentDialog";
import { AssignmentHistoryDialog } from "../assignment/AssignmentHistoryDialog";
import { UnassignDialog } from "../assignment/UnassignDialog";
import { HandoverDialog } from "../handover/HandoverDialog";
import { LoadIncidentDialog } from "../incident/LoadIncidentDialog";
import { JourneyOnBehalfDialog } from "../journey/JourneyOnBehalfDialog";

import type { HandoverRefusal } from "@/features/shipping/errors";
import type { Load } from "@/features/shipping/types";

export type LoadDialogKind =
  "handover" | "assign" | "reassign" | "unassign" | "assignHistory" | "journey" | "incident" | null;

/**
 * Hộp thoại của màn chuyến. Gắn với TRẠNG THÁI chuyến, không với quyền: ghi cache sau khi phân xe / bàn giao đổi trạng thái
 * chuyến và hộp thoại tự gỡ — kết quả do callback mức hook của mutation báo.
 */
export function LoadDialogs({
  load,
  dialog,
  onClose,
  onRefused,
  onDone,
}: {
  load: Load;
  dialog: LoadDialogKind;
  onClose: () => void;
  onRefused: (refusal: HandoverRefusal) => void;
  onDone: (load: Load) => void;
}) {
  const handoverable = load.status === LOAD_STATUS.ASSIGNED || load.status === LOAD_STATUS.LOADING;
  // Tick xác nhận bàn giao: chỉ khi đã in bộ chứng từ (keyed theo lần in — in lại thì hộp thoại tick lại từ đầu).
  // LOADING là chuyến cũ: bàn giao như chuyến đã phân xe (SPEC §4.3).
  if (dialog === "handover" && handoverable && load.documentPack) {
    return (
      <HandoverDialog
        key={load.documentPack.printId}
        load={load}
        onClose={onClose}
        onRefused={onRefused}
        onDone={onDone}
      />
    );
  }
  // BR-49: phân xe khi PLANNED; đổi xe / tài xế và bỏ phân xe khi ASSIGNED
  if (dialog === "assign" && load.status === LOAD_STATUS.PLANNED) {
    return <AssignmentDialog load={load} mode="assign" onClose={onClose} />;
  }
  if (dialog === "reassign" && load.status === LOAD_STATUS.ASSIGNED) {
    return <AssignmentDialog load={load} mode="reassign" onClose={onClose} />;
  }
  if (dialog === "unassign" && load.status === LOAD_STATUS.ASSIGNED) {
    return <UnassignDialog load={load} onClose={onClose} />;
  }
  if (dialog === "assignHistory") return <AssignmentHistoryDialog load={load} onClose={onClose} />;
  // Nhập thay mốc hành trình (GT-16): chỉ chuyến đang giao — "Về kho" đưa chuyến sang COMPLETED, hộp thoại tự gỡ
  if (dialog === "journey" && load.status === LOAD_STATUS.DISPATCHED) {
    return <JourneyOnBehalfDialog load={load} onClose={onClose} />;
  }
  // Ghi sự cố vận chuyển (BR-53): chuyến đang giao hoặc đã về kho
  const left = load.status === LOAD_STATUS.DISPATCHED || load.status === LOAD_STATUS.COMPLETED;
  if (dialog === "incident" && left) return <LoadIncidentDialog load={load} onClose={onClose} />;
  return null;
}
