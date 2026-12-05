/**
 * Shipping — dựng thân yêu cầu ghi nhận đặt xe (BE `POST loads/{id}/booking`, docs 09 §4.2 bước 6). Đặt xe là khai báo tay:
 * kho đặt xe ngoài hệ thống rồi ghi biển số, tài xế, SĐT, giá đã thoả thuận, ghi chú — không còn bên vận chuyển (NC-1) và không có mã
 * vận đơn (hệ thống cấp, NC-2). Pure — không gọi mạng.
 */

import type { BookingRequestBody, BookingValues } from "./types";

/** Thân yêu cầu đặt xe: biển số, tài xế, SĐT, giá đã thoả thuận chưa VAT (cùng bắt buộc, VC-11) + ghi chú nếu có. */
export function bookingRequestBody(values: BookingValues): BookingRequestBody {
  return {
    vehiclePlate: values.vehiclePlate,
    driverName: values.driverName,
    driverPhone: values.driverPhone,
    // `agreedPrice` luôn có ở đây: schema báo lỗi bắt buộc trước khi tới bước này
    agreedPrice: values.agreedPrice ?? 0,
    ...(values.note ? { note: values.note } : {}),
  };
}
