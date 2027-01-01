"use client";

import { PLATE_WORK_LABELS as L } from "@/constants/labels-plate-work";
import { PLATE_FEE_REASON_LABELS } from "@/constants/labels-quote-costing";
import { plateWorkLines } from "@/lib/domain/plate-work";
import { formatDate } from "@/lib/format/date";

import type { PlateWorkFacts } from "@/lib/domain/plate-work";

interface PlateWorkProps {
  /** null = SKU không có bản khuôn nào để nói (hoặc BE trước bảng giá khuôn). */
  work: PlateWorkFacts | null | undefined;
  /** Kèm thành tiền của mỗi lần làm, ở chỗ không có cột tiền bên cạnh. */
  withAmount?: boolean;
  /** Dòng phụ dưới tên khoản phí: chữ `ink-secondary` như mọi dòng phụ của bảng; việc còn chờ giá vẫn nổi. */
  quiet?: boolean;
}

/**
 * Phần việc khuôn của một SKU cho Sales (bảng giá khuôn §3.4): "Làm mới 3 bản × 500.000 ₫", "Bù thêm 1/4 bản × …", "Dùng lại
 * 3 bản", "Làm mới 3 bản · Chưa có giá". Mỗi lần làm một dòng. Chỉ đọc; dùng chung cho yêu cầu xin giá, báo giá, duyệt giá.
 * Cỡ chữ theo chỗ đặt.
 */
export function PlateWork({ work, withAmount = false, quiet = false }: PlateWorkProps) {
  if (!work) return null;
  const lines = plateWorkLines(work, withAmount);
  if (lines.length === 0) return null;
  return (
    <ul className="space-y-0.5">
      {lines.map((line) => (
        <li
          key={line.key}
          className={`tabular-nums ${
            line.waiting
              ? "text-warning-ink font-medium"
              : quiet
                ? "text-ink-secondary"
                : "text-ink-primary"
          }`}
        >
          {line.text}
        </li>
      ))}
      {/* The plates exist already; only their making is not paid for, which the work alone does not say. */}
      {work.reason === "UNPAID_MAKING" && work.makings.length > 0 && (
        <li className="text-ink-secondary">{PLATE_FEE_REASON_LABELS.UNPAID_MAKING}</li>
      )}
      {work.keepUntil && (
        <li className="text-ink-secondary">{L.keepUntil(formatDate(work.keepUntil))}</li>
      )}
    </ul>
  );
}
