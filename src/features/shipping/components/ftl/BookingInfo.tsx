"use client";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { FREIGHT_BOOKING_LABELS as FB } from "@/constants/labels-freight";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { formatPhone } from "../../format-phone";
import { InfoItem } from "../primitives";

import type { Load } from "@/features/shipping/types";

const B = UI_LABELS.shipping.ftl.booking;
const F = UI_LABELS.shipping.field;

/**
 * Thông tin đặt xe của chuyến (khai báo tay, docs 09 §4.2 bước 6): hãng (tên, mã ở chú thích), biển số, tài xế, SĐT, lúc đặt
 * và giá đã thoả thuận chưa VAT (VC-11). BE #569 bỏ cách đặt xe qua API, nguồn giá, ngân sách chuyến và kiểm ngân sách.
 */
export function BookingInfo({ load }: { load: Load }) {
  const booked = load.status !== LOAD_STATUS.PLANNED && load.status !== LOAD_STATUS.CANCELLED;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <InfoItem
        label={F.carrier}
        // Tên hãng; mã chỉ ở chú thích khi rê chuột (R3) — không còn "AHAMOVE Ahamove"
        value={
          load.carrierName ? (
            <span title={load.carrierCode ?? undefined}>{load.carrierName}</span>
          ) : (
            B.notBooked
          )
        }
      />
      <InfoItem
        label={F.vehiclePlate}
        value={load.vehiclePlate ?? "—"}
        mono={!!load.vehiclePlate}
      />
      <InfoItem label={F.driverName} value={load.driverName ?? "—"} />
      <InfoItem
        label={F.driverPhone}
        value={load.driverPhone ? formatPhone(load.driverPhone) : "—"}
      />
      {booked && load.bookedAt && (
        <>
          <InfoItem label={B.bookedAt} value={formatDateTime(load.bookedAt)} />
          <InfoItem label={B.bookedBy} value={load.bookedByName ?? "—"} />
        </>
      )}
      {booked && (
        <InfoItem
          label={FB.bookedPrice}
          value={load.bookedPrice == null ? FB.unpriced : formatMoney(load.bookedPrice, "VND")}
          mono={load.bookedPrice != null}
        />
      )}
    </div>
  );
}
