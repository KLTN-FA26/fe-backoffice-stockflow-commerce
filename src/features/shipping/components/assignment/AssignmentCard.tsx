"use client";

import { Ban, History, Truck, UserRoundCog } from "lucide-react";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { isAssigned } from "@/features/shipping/assignment-selectors";
import { hasLoadAction } from "@/features/shipping/lifecycle";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";

import { formatPhone } from "@/lib/format";
import { InfoItem, Section } from "../primitives";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";

const A = UI_LABELS.shipping.assignment.card;

export type AssignmentDialogKind = "assign" | "reassign" | "unassign" | "assignHistory";

/** Thẻ hiện ở chuyến chờ / đã phân xe, và ở chuyến đã đi nếu có phân xe (chuyến cũ xem khối "Thông tin đặt xe (cũ)"). */
export function showsAssignmentCard(load: Load): boolean {
  return (
    load.status === LOAD_STATUS.PLANNED || load.status === LOAD_STATUS.ASSIGNED || isAssigned(load)
  );
}

/**
 * Xe & tài xế của chuyến (docs 09 §4.2 bước 6, BR-42, BR-49 — XR-2): biển số, tài xế, điện thoại, người phân, lúc phân, ghi chú.
 * Nút theo `allowedLoadActions` (quyền + trạng thái): PLANNED "Phân xe & tài xế"; ASSIGNED "Đổi xe / tài xế" + "Bỏ phân xe"
 * (đỏ, cuối); "Lịch sử phân xe" luôn có. Sau bàn giao thẻ chỉ để xem. Backend phải re-check (BR-49).
 */
export function AssignmentCard({
  load,
  actions,
  onOpen,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  onOpen: (dialog: AssignmentDialogKind) => void;
}) {
  if (!showsAssignmentCard(load)) return null;
  const assign = hasLoadAction(actions, "assign");
  const reassign = hasLoadAction(actions, "reassign");
  const unassign = hasLoadAction(actions, "unassign");
  const history = (
    <ActionTrigger
      key="history"
      icon={History}
      label={A.history}
      onClick={() => onOpen("assignHistory")}
    />
  );
  const main =
    (assign && (
      <ActionTrigger key="assign" icon={Truck} label={A.assign} onClick={() => onOpen("assign")} />
    )) ||
    (reassign && (
      <ActionTrigger
        key="reassign"
        icon={UserRoundCog}
        label={A.reassign}
        onClick={() => onOpen("reassign")}
      />
    ));
  const unassignItem = unassign && (
    <ActionTrigger
      key="unassign"
      icon={Ban}
      label={A.unassign}
      danger
      onClick={() => onOpen("unassign")}
    />
  );
  return (
    <Section
      title={A.title}
      actions={
        // Luật split-button: MỘT nút + "▾" cho việc phụ; bỏ phân xe (phá huỷ) đặt cuối. Nút viền: nút chính ở đầu trang
        <SplitActions quiet primary={main || history} menuLabel={A.moreActions} hasMenu={!!main}>
          {main && history}
          {unassignItem}
        </SplitActions>
      }
    >
      {load.status === LOAD_STATUS.PLANNED && (
        <p className="text-ink-secondary mb-3 text-[0.8125rem]">{A.hintPlanned}</p>
      )}
      <AssignmentFacts load={load} />
      {load.status === LOAD_STATUS.ASSIGNED && load.documentPack && (
        <p className="text-ink-tertiary mt-3 text-xs">{A.reprintHint}</p>
      )}
    </Section>
  );
}

/** Ô thông số của lần phân xe hiện tại; chưa phân thì chỉ một dòng "Chưa phân xe". */
function AssignmentFacts({ load }: { load: Load }) {
  if (!isAssigned(load)) {
    return <InfoItem label={A.vehiclePlate} value={A.notAssigned} />;
  }
  // q2: tên / điện thoại tài xế BE chụp lại lên chuyến lúc phân — dùng khi `assignedDriver` thiếu trường
  const name = load.assignedDriver?.name ?? load.driverName;
  const phone = load.assignedDriver?.phone ?? load.driverPhone;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <InfoItem label={A.vehiclePlate} value={load.assignedVehicle?.plate ?? "—"} mono />
      <InfoItem label={A.driverName} value={name ?? "—"} />
      <InfoItem label={A.driverPhone} value={phone ? formatPhone(phone) : "—"} />
      {load.assignedAt && <InfoItem label={A.assignedAt} value={formatDateTime(load.assignedAt)} />}
      {load.assignedByName && <InfoItem label={A.assignedBy} value={load.assignedByName} />}
      {load.assignmentNote && (
        <div className="col-span-2 md:col-span-4">
          <InfoItem label={A.note} value={load.assignmentNote} />
        </div>
      )}
    </div>
  );
}
