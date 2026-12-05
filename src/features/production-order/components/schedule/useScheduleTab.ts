import { parseAsStringLiteral, useQueryState } from "nuqs";

export const SCHEDULE_TABS = ["all", "batches", "orders"] as const;
export type ScheduleTab = (typeof SCHEDULE_TABS)[number];

/**
 * Tab đang mở của lịch trên URL (`?tab=`, state-persistence: gửi link thấy đúng tab). Chưa chọn → mở "Tất cả" (quy
 * tắc chung của mọi danh sách: mở ở "Tất cả") khi người dùng đọc được danh sách Đơn sản xuất (`showAll`) — không cần
 * chờ số đếm. Người không đọc được danh sách (không có tab "Tất cả") giữ luật cũ: "Cần lập" khi người dùng lập được
 * Đơn sản xuất VÀ đang có đợt cần lập (việc phải làm trước); không thì "Đơn sản xuất đang mở" — không mở sẵn một tab
 * rỗng. `batchCount` vắng (đang tải), URL chưa chọn và không có tab "Tất cả" → `null`: chưa biết tab, đừng hiện một
 * tab rồi nhảy sang tab khác khi dữ liệu về.
 */
export function useScheduleTab(
  canDrawUp: boolean,
  batchCount: number | undefined,
  showAll: boolean,
) {
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(SCHEDULE_TABS));
  let fallback: ScheduleTab | null = null;
  if (showAll) fallback = "all";
  else if (batchCount !== undefined) fallback = canDrawUp && batchCount > 0 ? "batches" : "orders";
  return { tab: tab ?? fallback, setTab: (next: ScheduleTab) => void setTab(next) };
}
