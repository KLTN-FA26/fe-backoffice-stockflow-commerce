import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import type { SalesContract } from "./sales-contract-schemas";
import type { Order } from "./types";

/** Kết quả sau khi ký (F-04.3) theo trạng thái đơn đọc lại. */
export function signOutcomeText(order: Pick<Order, "status" | "holdReason">): string | null {
  if (order.status === "Pending Payment")
    return "Đã ký. Đơn chờ thanh toán đợt khi ký (chưa giữ hàng).";
  if (order.status === "Confirmed") return "Đã ký. Đơn đã xác nhận.";
  if (order.status === "On Hold" && order.holdReason === "CREDIT")
    return "Đã ký. Đơn đang chờ Kế toán duyệt tín dụng.";
  return null;
}

/**
 * Mục 10: các đợt giao có cửa sổ kết thúc trước HÔM NAY (không phải ngày ký — ngày ký luôn ≤ hôm nay).
 * `today` là "YYYY-MM-DD" theo Asia/Ho_Chi_Minh. Chỉ để cảnh báo, không chặn ghi nhận đã ký.
 */
export function passedBatches(
  contract: Pick<SalesContract, "deliverySchedule">,
  today: string,
): { seq: number; windowEnd: string }[] {
  return contract.deliverySchedule.flatMap((batch) =>
    batch.windowEnd && batch.windowEnd < today
      ? [{ seq: batch.seq, windowEnd: batch.windowEnd }]
      : [],
  );
}

export function passedBatchesText(passed: readonly { seq: number }[]): string | null {
  if (passed.length === 0) return null;
  return `Đợt giao ${passed.map((batch) => batch.seq).join(", ")} đã qua — sau khi ký dùng 'Dời cửa sổ giao' ở khối Lịch giao để đặt lại.`;
}

/**
 * Gửi hợp đồng cần mọi đợt giao có cửa sổ giao và không đợt nào bắt đầu trước hôm nay (docs 14 §4.3 bước 11, BR-23; BE
 * `ContractTerms.requireWindows`). Tính trước để nút "Gửi hợp đồng" khoá kèm lý do, thay vì để Sale bấm rồi mới nghe lỗi.
 * `today` là "YYYY-MM-DD" theo Asia/Ho_Chi_Minh. UI-only — BE vẫn kiểm lại.
 */
export function sendBlockers(
  contract: Pick<SalesContract, "deliverySchedule">,
  today: string,
): { missing: number[]; past: number[] } {
  const missing: number[] = [];
  const past: number[] = [];
  contract.deliverySchedule.forEach((batch, index) => {
    const seq = batch.seq ?? index + 1;
    if (!batch.windowStart) missing.push(seq);
    else if (batch.windowStart < today) past.push(seq);
  });
  return { missing, past };
}

/** Một dòng "Còn thiếu: …" dưới nút Gửi hợp đồng (R7); `null` khi gửi được. */
export function sendBlockersText(blockers: { missing: number[]; past: number[] }): string | null {
  const parts: string[] = [];
  if (blockers.missing.length > 0)
    parts.push(ORDER_CONTRACT_LABELS.sendBlocked.missing(blockers.missing));
  if (blockers.past.length > 0) parts.push(ORDER_CONTRACT_LABELS.sendBlocked.past(blockers.past));
  return parts.length > 0 ? parts.join(" ") : null;
}

/** Mục 29: BE `FileCategory.DOCUMENT` — pdf, docx, xlsx, jpeg, png (else 415). `.webp` is not accepted. */
const SIGNED_FILE_TYPES: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "image/jpeg": ".jpg,.jpeg",
  "image/png": ".png",
};
export const SIGNED_FILE_ACCEPT = Object.keys(SIGNED_FILE_TYPES).join(",");
export const SIGNED_FILE_TYPE_MESSAGE = "Chỉ nhận PDF, Word, Excel hoặc ảnh JPG/PNG.";

/**
 * MIME type first; some browsers leave it empty (or say `application/octet-stream`) for Office files, so fall
 * back to the extension in both cases.
 */
export function isSignedFileTypeAllowed(file: Pick<File, "name" | "type">): boolean {
  if (file.type && file.type !== "application/octet-stream") return file.type in SIGNED_FILE_TYPES;
  const name = file.name.toLowerCase();
  return Object.values(SIGNED_FILE_TYPES)
    .flatMap((extensions) => extensions.split(","))
    .some((extension) => name.endsWith(extension));
}
