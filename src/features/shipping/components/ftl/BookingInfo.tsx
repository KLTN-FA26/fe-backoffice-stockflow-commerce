"use client";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { FREIGHT_BUDGET_STATUS, FREIGHT_PRICE_SOURCE } from "@/constants/freight";
import {
  FREIGHT_BOOKING_LABELS as FB,
  FREIGHT_BUDGET_STATUS_LABELS,
  FREIGHT_CHECK_LABELS,
  FREIGHT_PRICE_SOURCE_LABELS,
} from "@/constants/labels-freight";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { freightCheckOf } from "@/features/shipping/freight-selectors";
import { isApiBookedLoad } from "@/features/shipping/ftl-selectors";

import { formatPhone } from "../../format-phone";
import { InfoItem } from "../primitives";

import type { Load } from "@/features/shipping/types";

const B = UI_LABELS.shipping.ftl.booking;
const F = UI_LABELS.shipping.field;
const CONNECTION = UI_LABELS.shipping.waybill.carriers.connectionType;
/** Nguồn giá vắng / lạ (BE tolerant enum). */
const UNKNOWN = "UNKNOWN";

/** "Cách đặt xe": hãng tích hợp API là "Đặt xe tự động qua <hãng>"; hãng khác theo kiểu kết nối (không còn nhãn kỹ thuật "Tích hợp API đặt xe"). */
function bookingWay(load: Load): string | null {
  if (!load.carrierConnectionType) return null;
  return isApiBookedLoad(load) && load.carrierName
    ? B.automaticVia(load.carrierName)
    : CONNECTION[load.carrierConnectionType];
}

/**
 * Thông tin đặt xe của chuyến: hãng (tên, mã ở chú thích), biển số, tài xế, SĐT, cách đặt xe, lúc đặt. Hãng đặt xe qua API:
 * tài xế / SĐT "Chờ hãng cập nhật" (về qua webhook), biển số "Nhập khi ký bàn giao" (hãng không gửi — docs 09 §4.2 bước 6).
 */
export function BookingInfo({ load }: { load: Load }) {
  const booked = load.status !== LOAD_STATUS.PLANNED && load.status !== LOAD_STATUS.CANCELLED;
  const waitCarrier = isApiBookedLoad(load) && booked;
  const way = bookingWay(load);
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
        value={load.vehiclePlate ?? (waitCarrier ? B.plateAtHandover : "—")}
        mono={!!load.vehiclePlate}
      />
      <InfoItem
        label={F.driverName}
        value={load.driverName ?? (waitCarrier ? B.waitCarrier : "—")}
      />
      <InfoItem
        label={F.driverPhone}
        value={load.driverPhone ? formatPhone(load.driverPhone) : waitCarrier ? B.waitCarrier : "—"}
      />
      {way && <InfoItem label={B.connection} value={way} />}
      {booked && load.bookedAt && (
        <>
          <InfoItem label={B.bookedAt} value={formatDateTime(load.bookedAt)} />
          <InfoItem label={B.bookedBy} value={load.bookedByName ?? "—"} />
        </>
      )}
      {booked && <BookedPrice load={load} />}
    </div>
  );
}

/**
 * Giá đặt xe đã lưu (VC-11; HOP-DONG-API §3.4 F4): giá chưa VAT, VAT của hãng (chỉ giá ước tính của hãng API), nguồn giá,
 * ngân sách chuyến lúc đặt và giá có được so với ngân sách không (`freightCheck`). Review fix 2026-12-01: chuyến không được
 * kiểm mà hãng không báo giá ghi nguồn UNAVAILABLE, không có giá — nói "Không lấy được giá của hãng". Chuyến đặt trước khi
 * áp dụng không có gì → một dòng "Chưa ghi giá".
 */
function BookedPrice({ load }: { load: Load }) {
  const unavailable = load.bookedPriceSource === FREIGHT_PRICE_SOURCE.UNAVAILABLE;
  if (load.bookedPrice == null && !unavailable)
    return <InfoItem label={FB.bookedPrice} value={FB.unpriced} />;
  const budget =
    load.freightBudget == null
      ? FREIGHT_BUDGET_STATUS_LABELS[load.freightBudgetStatus ?? FREIGHT_BUDGET_STATUS.NONE]
      : formatMoney(load.freightBudget, "VND");
  const check = freightCheckOf({
    budgetStatus: load.freightBudgetStatus,
    freightCheck: load.freightCheck,
  });
  return (
    <>
      {load.bookedPrice == null ? (
        <InfoItem label={FB.bookedPrice} value={FREIGHT_PRICE_SOURCE_LABELS.UNAVAILABLE} />
      ) : (
        <InfoItem label={FB.bookedPrice} value={formatMoney(load.bookedPrice, "VND")} mono />
      )}
      {load.bookedPriceVat != null && (
        <InfoItem label={FB.bookedVat} value={formatMoney(load.bookedPriceVat, "VND")} mono />
      )}
      <InfoItem
        label={FB.bookedSource}
        value={FREIGHT_PRICE_SOURCE_LABELS[load.bookedPriceSource ?? UNKNOWN]}
      />
      <InfoItem label={FB.bookedBudget} value={budget} mono={load.freightBudget != null} />
      <InfoItem label={FB.freightCheck} value={FREIGHT_CHECK_LABELS[check]} />
    </>
  );
}
