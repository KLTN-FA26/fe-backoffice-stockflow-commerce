/**
 * Hàng việc của trang "Việc của bạn" theo hồ sơ công việc (HOP-DONG-API-1 §E2, KE-HOACH §2.3, §3.3, §4.3). Mỗi hàng là
 * MỘT lệnh đếm BE; link của hàng mở danh sách với **đúng tên và giá trị** các tham số BE của lệnh đếm (quy ước chung
 * của đợt 1 — số trên ô bằng số dòng danh sách, C-Q "count equals list"). Ngoại lệ ghi rõ ở `linkParams`: chat dùng
 * khoá URL riêng của hộp thư (§E2), hàng chờ công nợ mở đúng tab, danh sách sản phẩm lọc trạng thái bằng khoá riêng.
 *
 * Giá trị trạng thái là enum BE (chép nguyên văn từ §E2 / §C). Quyền của hàng là UI-only — BE kiểm lại mọi lệnh.
 */
import { financeCards } from "./work-queues-finance";
import { salesLeadCards } from "./work-queues-lead";
import { salesCards } from "./work-queues-sales";

import type { WorkProfileKey } from "@/components/backoffice/work-profiles";
import type { WorkQueueCardDef } from "./work-queue-row";

export { workQueueHref, workQueueRequestParams } from "./work-queue-row";
export type { WorkQueueCardDef, WorkQueueCountField, WorkQueueRow } from "./work-queue-row";

/** Hồ sơ có trang "Việc của bạn" — hồ sơ Kho dùng tổng quan sàn kho (`WarehouseFloor`) thay vì thẻ hàng việc. */
export type WorkQueueProfile = Exclude<WorkProfileKey, "warehouse">;

/** Thẻ của hồ sơ; `today` = ngày làm việc Việt Nam (yyyy-MM-dd) cho mốc "sắp hết hạn". */
export function workQueueCards(profile: WorkQueueProfile, today: string): WorkQueueCardDef[] {
  if (profile === "sales") return salesCards(today);
  if (profile === "sales-lead") return salesLeadCards();
  return financeCards();
}
