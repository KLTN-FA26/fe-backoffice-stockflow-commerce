/**
 * Phần việc khuôn Sales đọc (bảng giá khuôn 23/12, hợp đồng §3.4): làm gì, mấy bản, bao nhiêu tiền một bản. Khác
 * `PLATE_SET_CAUSE_LABELS` (nguyên do của một bộ khuôn, màn Bộ khuôn): ở đây là việc phải làm.
 */

import type { PlateFeeReason, PlateSetCause } from "./quote-costing";

/** Một lần làm khuôn khách trả, theo `PlateSetCause`. */
export const PLATE_WORK_CAUSE_LABELS = {
  NEW_DESIGN: "Làm mới",
  PARTIAL: "Bù thêm",
  PER_RUN: "Làm mỗi lần in",
  REMAKE_EXPIRED: "Làm lại · hết hạn",
  REMAKE_WORN: "Làm lại · mòn",
  REMAKE_WORKSHOP: "Làm lại · lỗi nhà in",
  REMAKE_PRODUCER: "Làm lại · đổi nhà in",
  BACKFILL: "Làm khuôn",
} as const satisfies Record<PlateSetCause, string>;

/**
 * Không phải làm gì cho khách này nhưng không phải vì khuôn còn dùng: nói ai trả. `USABLE_SET` là "Dùng lại", không cần
 * thêm chữ.
 */
export const PLATE_WORK_NOT_CHARGED_LABELS: Partial<Record<PlateFeeReason, string>> = {
  FEE_CARRIED: "Đơn khác đã thu",
  COMPANY_BORNE: "Công ty chịu",
  SHARED_ON_QUOTE: "Dòng khác đã tính",
};

export const PLATE_WORK_LABELS = {
  title: "Khuôn",
  /** Nhãn dòng tiền khuôn chỉ đọc trong hộp thoại (duyệt thiết kế, làm lại, làm đủ bộ). */
  price: "Tiền khuôn",
  /** Lần làm có nguyên do màn này chưa biết. */
  making: "Làm khuôn",
  reuse: "Dùng lại",
  plates: (count: string) => `${count} bản`,
  /** Bù thêm: số bản làm thêm trên số bản in cùng lúc. */
  platesOf: (count: string, total: string) => `${count}/${total} bản`,
  times: (unitPrice: string) => ` × ${unitPrice}`,
  equals: (amount: string) => ` = ${amount}`,
  and: (text: string) => ` · ${text}`,
  perPlate: (unitPrice: string) => `${unitPrice} / bản`,
  noPrice: "Chưa có giá",
  keepUntil: (day: string) => `Lưu khuôn đến ${day}`,
} as const;
