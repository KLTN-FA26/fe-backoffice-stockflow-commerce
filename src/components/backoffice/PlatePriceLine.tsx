"use client";

import { PLATE_WORK_LABELS as L } from "@/constants/labels-plate-work";
import { platePriceText } from "@/lib/domain/plate-work";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";

import type { PlatePriceFacts } from "@/lib/domain/plate-work";

/**
 * Tiền khuôn của lần làm sắp quyết, chỉ đọc: hệ thống lấy từ bảng giá khuôn, không ai gõ. Chưa có giá vẫn quyết được. Dùng ở
 * hộp duyệt thiết kế và hộp làm lại / làm đủ bộ khuôn.
 */
export function PlatePriceLine({ price }: { price: PlatePriceFacts }) {
  return (
    <dl className="flex flex-col gap-1">
      <dt className={FIELD_LABEL_CLASS}>{L.price}</dt>
      <dd
        className={`text-sm tabular-nums ${price.unitPrice === null ? "text-warning-ink" : "text-ink-primary"}`}
      >
        {platePriceText(price)}
      </dd>
    </dl>
  );
}
