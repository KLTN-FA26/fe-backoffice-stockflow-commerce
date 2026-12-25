"use client";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { isAutoCancelled } from "@/features/shipping/ftl-selectors";
import { loadLifecycle } from "@/features/shipping/load-lifecycle";
import { warehouseRefLabel } from "@/features/shipping/selectors";
import {
  LifecycleSteps,
  ProfileFact,
  ProfileFrame,
  rowFillSpans,
} from "@/components/shared/ObjectPage";

import { formatPhone } from "@/lib/format";
import { showsAssignmentCard } from "../assignment/AssignmentCard";
import { TripCodes } from "./TripCodes";

import type { ReactNode } from "react";
import type { Load } from "@/features/shipping/types";

const L = UI_LABELS.shipping.load;
const F = UI_LABELS.shipping.field;
const P = UI_LABELS.shipping.pack.lifecycle;
const J = UI_LABELS.shipping.journey;
const dt = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : null);
const mono = (value: string | null | undefined) =>
  value ? <span className="font-mono">{value}</span> : null;

/**
 * Khung hồ sơ của chuyến: vòng đời (Lên kế hoạch → Phân xe & tài xế → In bộ chứng từ → Bàn giao → Đang giao → Kết quả giao → Về
 * kho, kèm mốc giờ của bước đã qua), kho, bàn giao, về kho (BR-55: lúc, người bấm, "Nhập thay" khi Quản lý kho nhập thay —
 * GT-16), huỷ; mã vạch của mã chuyến ở cuối (BR-24). Biển số và tài xế chỉ ở thẻ "Xe & tài xế"; chuyến cũ không có thẻ đó thì
 * hiện ở đây. Mã vận đơn của chuyến cũ ở khối "Thông tin đặt xe (cũ)".
 */
export function LoadInfoCard({ load }: { load: Load }) {
  const lifecycle = loadLifecycle(load);
  const withVehicle = load.status !== LOAD_STATUS.PLANNED && !showsAssignmentCard(load);
  const facts: [string, ReactNode][] = [
    // Mã + tên kho do BE trả (#286) — không tải danh mục kho; BE cũ chưa trả thì bỏ ô, không hiện UUID
    [F.warehouse, warehouseRefLabel(load)],
    [F.vehiclePlate, withVehicle && mono(load.vehiclePlate)],
    [F.driverName, withVehicle && load.driverName],
    [F.driverPhone, withVehicle && load.driverPhone && formatPhone(load.driverPhone)],
    [L.dispatchedAt, dt(load.dispatchedAt)],
    [L.dispatchedBy, load.dispatchedAt && load.dispatchedByName],
    // Chuyến bàn giao theo cách cũ (trước 04/12/2026) còn người ký bên vận chuyển / mã biên bản; chuyến mới không có
    [L.representative, load.dispatchedAt && load.carrierRepresentative],
    [L.signatureRef, load.dispatchedAt && mono(load.signatureRef)],
    [J.completedAt, dt(load.completedAt)],
    [
      J.completedBy,
      load.completedAt &&
        load.completedByName &&
        (load.completedOnBehalf ? `${load.completedByName} (${J.onBehalf})` : load.completedByName),
    ],
    [L.cancelledAt, dt(load.cancelledAt)],
    [
      L.cancelReason,
      // Lý do tự huỷ do BE viết bằng tiếng Anh → câu tiếng Việt
      load.cancelledAt &&
        (isAutoCancelled(load)
          ? UI_LABELS.shipping.ftl.bookingToCancel.autoCancelled
          : load.cancelReason),
    ],
  ];
  const shown = facts.filter(([, value]) => value);
  const spans = rowFillSpans(shown.length);
  return (
    <ProfileFrame
      label={L.info}
      head={
        lifecycle && (
          <LifecycleSteps
            label={P.label}
            steps={lifecycle.steps}
            current={lifecycle.current}
            notes={lifecycle.notes}
          />
        )
      }
      footer={
        <>
          {/* BR-24: mã chuyến in mã vạch trên biên bản bàn giao — hiện cùng dạng để quét thử */}
          <TripCodes value={load.code} />
          {load.handoverNote && (
            <p className="text-ink-secondary mt-3 text-[0.8125rem]">
              {L.handoverNote}: {load.handoverNote}
            </p>
          )}
        </>
      }
    >
      {shown.map(([label, value], index) => (
        <ProfileFact key={label} label={label} span={spans[index]}>
          {value}
        </ProfileFact>
      ))}
    </ProfileFrame>
  );
}
