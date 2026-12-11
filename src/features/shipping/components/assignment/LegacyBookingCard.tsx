"use client";

import { UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { hasLegacyBooking, isAssigned } from "@/features/shipping/assignment-selectors";

import { formatPhone } from "../../format-phone";
import { LoadWaybillFiles } from "../load/LoadWaybillFiles";
import { InfoItem, Section } from "../primitives";

import type { Load } from "@/features/shipping/types";

const G = UI_LABELS.shipping.assignment.legacy;

/**
 * "Thông tin đặt xe (cũ)" — chuyến trước XR-2 (đặt xe thuê ngoài; docs 09 §5.2 ⚠️, BR-24: chuyến cũ giữ mã vận đơn và giá, chỉ
 * đọc): biển số, tài xế, mã vận đơn, giá đặt xe, lúc đặt, ghi chú, và file vận đơn cũ (chỉ tải xuống). Chuyến đã được phân xe
 * lại thì biển số / tài xế là của lần phân — khối này chỉ còn mã vận đơn, giá, lúc đặt.
 */
export function LegacyBookingCard({ load }: { load: Load }) {
  if (!hasLegacyBooking(load)) return null;
  const showVehicle = !isAssigned(load);
  const driver = [load.driverName, load.driverPhone ? formatPhone(load.driverPhone) : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <Section title={G.title} description={G.hint}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {showVehicle && load.vehiclePlate && (
            <InfoItem label={G.vehiclePlate} value={load.vehiclePlate} mono />
          )}
          {showVehicle && driver && <InfoItem label={G.driver} value={driver} />}
          {load.waybillNo && <InfoItem label={G.waybillNo} value={load.waybillNo} mono />}
          {load.bookedPrice != null && (
            <InfoItem label={G.bookedPrice} value={formatMoney(load.bookedPrice, "VND")} mono />
          )}
          {load.bookedAt && <InfoItem label={G.bookedAt} value={formatDateTime(load.bookedAt)} />}
          {load.bookedByName && <InfoItem label={G.bookedBy} value={load.bookedByName} />}
          {load.bookingNote && (
            <div className="col-span-2 md:col-span-4">
              <InfoItem label={G.note} value={load.bookingNote} />
            </div>
          )}
        </div>
      </Section>
      <LoadWaybillFiles load={load} />
    </>
  );
}
