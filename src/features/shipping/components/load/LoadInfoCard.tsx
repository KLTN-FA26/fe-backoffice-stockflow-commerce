"use client";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { isAutoCancelled } from "@/features/shipping/ftl-selectors";
import { loadLifecycle } from "@/features/shipping/load-lifecycle";
import { warehouseRefLabel } from "@/features/shipping/selectors";
import { LifecycleSteps } from "@/components/shared/ObjectPage";
import { StatusDot } from "@/components/shared/StatusDot";

import { formatPhone } from "../../format-phone";
import { InfoItem } from "../primitives";
import { TripCodes } from "./TripCodes";

import type { Load } from "@/features/shipping/types";

const L = UI_LABELS.shipping.load;
const F = UI_LABELS.shipping.field;
const P = UI_LABELS.shipping.pack.lifecycle;
const J = UI_LABELS.shipping.journey;
const dt = (iso: string | null | undefined) => (iso ? formatDateTime(iso) : "—");

/**
 * Thông tin chuyến: vòng đời (Lên kế hoạch → Phân xe & tài xế → In bộ chứng từ → Bàn giao → Đang giao → Kết quả giao → Về kho,
 * kèm mốc giờ của bước đã qua), mã chuyến (BR-24 — mã duy nhất, kèm mã vạch), kho, xe, tài xế, mốc thời gian, về kho (BR-55: lúc,
 * người bấm, "Nhập thay" khi Quản lý kho nhập thay — GT-16). Mã vận đơn của chuyến cũ ở khối "Thông tin đặt xe (cũ)".
 */
export function LoadInfoCard({
  load,
  actions,
}: {
  load: Load;
  /** Nút thao tác của chuyến (trang không còn tiêu đề) — cạnh trạng thái. */
  actions?: React.ReactNode;
}) {
  const lifecycle = loadLifecycle(load);
  return (
    <section className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow)">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 className="text-ink-primary text-[0.9375rem] font-semibold">{L.info}</h2>
          <StatusDot domain="shipment" status={load.status} size="md" withIcon />
        </div>
        {actions}
      </div>
      {lifecycle && (
        <div className="mb-4">
          <LifecycleSteps
            label={P.label}
            steps={lifecycle.steps}
            current={lifecycle.current}
            notes={lifecycle.notes}
          />
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <InfoItem label={L.code} value={load.code} mono />
        {/* Mã + tên kho do BE trả (#286) — không tải danh mục kho; BE cũ chưa trả thì "—", không hiện UUID */}
        <InfoItem label={F.warehouse} value={warehouseRefLabel(load) ?? "—"} />
        {/* Chưa phân xe: biển số / tài xế còn lại (nếu có) là của lần đặt xe cũ — xem "Thông tin đặt xe (cũ)" */}
        {load.status !== LOAD_STATUS.PLANNED && (
          <>
            <InfoItem label={F.vehiclePlate} value={load.vehiclePlate ?? "—"} mono />
            <InfoItem label={F.driverName} value={load.driverName ?? "—"} />
            <InfoItem
              label={F.driverPhone}
              value={load.driverPhone ? formatPhone(load.driverPhone) : "—"}
            />
          </>
        )}
        {load.dispatchedAt && (
          <>
            <InfoItem label={L.dispatchedAt} value={dt(load.dispatchedAt)} />
            <InfoItem label={L.dispatchedBy} value={load.dispatchedByName ?? "—"} />
            {/* Chuyến bàn giao theo cách cũ (trước 04/12/2026) còn người ký bên vận chuyển / mã biên bản; chuyến mới không có */}
            {load.carrierRepresentative && (
              <InfoItem label={L.representative} value={load.carrierRepresentative} />
            )}
            {load.signatureRef && (
              <InfoItem label={L.signatureRef} value={load.signatureRef} mono />
            )}
          </>
        )}
        {load.completedAt && (
          <>
            <InfoItem label={J.completedAt} value={dt(load.completedAt)} />
            <InfoItem
              label={J.completedBy}
              value={
                load.completedOnBehalf
                  ? `${load.completedByName ?? "—"} (${J.onBehalf})`
                  : (load.completedByName ?? "—")
              }
            />
          </>
        )}
        {load.cancelledAt && (
          <>
            <InfoItem label={L.cancelledAt} value={dt(load.cancelledAt)} />
            <InfoItem
              label={L.cancelReason}
              // Lý do tự huỷ do BE viết bằng tiếng Anh → câu tiếng Việt
              value={
                isAutoCancelled(load)
                  ? UI_LABELS.shipping.ftl.bookingToCancel.autoCancelled
                  : (load.cancelReason ?? "—")
              }
            />
          </>
        )}
      </div>
      {/* BR-24: mã chuyến in mã vạch trên biên bản bàn giao — hiện cùng dạng để quét thử */}
      <TripCodes value={load.code} />
      {load.handoverNote && (
        <p className="text-ink-secondary mt-3 text-[0.8125rem]">
          {L.handoverNote}: {load.handoverNote}
        </p>
      )}
    </section>
  );
}
