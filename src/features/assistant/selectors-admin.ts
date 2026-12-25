/**
 * Hàm thuần của hai trang quản trị trợ lý (contract §5): nhãn vai trò / tính năng, tông của kết quả công cụ, lọc thống kê
 * phía FE (BE `GET /usage` không có tham số tính năng / vai trò) và gộp lượt dùng theo ngày cho biểu đồ.
 */
import { ASSISTANT_FEATURE_LABELS, USAGE_LABELS } from "@/constants/labels-assistant-admin";

import { addDays, inclusiveDays, presetRange } from "@/lib/date-range";
import { roleDisplayName } from "@/lib/references/role-options";

import type { AssistantTone } from "./selectors";
import type { MarkedAnswer, Usage } from "./types";

type UsageRow = Usage["rows"][number];
type ToolOutcome = MarkedAnswer["tools"][number]["outcome"];

/** contract §5.2: vai trò tạo lúc chạy được BE đếm là `OTHER`. */
const OTHER_ROLE = "OTHER";
/** contract §5.2: người giữ nhiều vai trò → các mã nối bằng `+`. */
const ROLE_SEPARATOR = "+";
/** Mặc định của cả hai trang = 30 ngày gần nhất (contract §5.1, §5.2). */
export const ASSISTANT_ADMIN_DEFAULT_DAYS = 30;

/** Tên một mã vai trò (mã lạ → chữ đọc được, không hiện enum trần). */
export function roleCodeLabel(code: string): string {
  return code === OTHER_ROLE ? USAGE_LABELS.otherRole : roleDisplayName(code);
}

/** `SALES_STAFF+SALES_MANAGER` → "Nhân viên kinh doanh + Quản lý kinh doanh". */
export function usageRoleLabel(role: string): string {
  return role.split(ROLE_SEPARATOR).filter(Boolean).map(roleCodeLabel).join(USAGE_LABELS.roleJoin);
}

export function featureLabel(key: string): string {
  return ASSISTANT_FEATURE_LABELS[key] ?? key;
}

/** Kết quả công cụ: tra được → xanh; không thấy / không hợp lệ → cảnh báo; bị chặn / lỗi → đỏ; giá trị lạ → trung tính. */
export function toolOutcomeTone(outcome: ToolOutcome): AssistantTone {
  switch (outcome) {
    case "OK":
      return "positive";
    case "NOT_FOUND":
    case "INVALID":
      return "warning";
    case "DENIED":
    case "FAILED":
      return "danger";
    default:
      return "neutral";
  }
}

/** Ca kiểm thử dạng chữ để dán vào `golden-set.json` (contract §5.1 `goldenCase`). */
export function goldenCaseText(answer: Pick<MarkedAnswer, "goldenCase">): string {
  return JSON.stringify(answer.goldenCase ?? null, null, 2);
}

/** Khoảng mặc định: 30 ngày gần nhất tính tới hôm nay theo giờ Asia/Ho_Chi_Minh. */
export function defaultUsageRange(today?: string): { from: string; to: string } {
  return presetRange(ASSISTANT_ADMIN_DEFAULT_DAYS, today);
}

/** Các vai trò có trong số liệu (để lọc), theo thứ tự xuất hiện. */
export function usageRoles(rows: readonly UsageRow[]): string[] {
  return [...new Set(rows.map((row) => row.role))];
}

/** Lọc phía FE: danh sách rỗng = không lọc theo chiều đó. */
export function filterUsageRows(
  rows: readonly UsageRow[],
  features: readonly string[],
  roleFilter: readonly string[],
): UsageRow[] {
  return rows.filter(
    (row) =>
      (features.length === 0 || features.includes(row.featureKey)) &&
      (roleFilter.length === 0 || roleFilter.includes(row.role)),
  );
}

/** Tổng lượt mỗi ngày trong `[from, to]`, kể cả ngày không có lượt (= 0) để trục thời gian không bị khuyết. */
export function dailyUses(
  rows: readonly UsageRow[],
  range: { from: string; to: string },
): { day: string; uses: number }[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.day, (totals.get(row.day) ?? 0) + row.uses);
  return Array.from({ length: Math.max(0, inclusiveDays(range)) }, (_, index) => {
    const day = addDays(range.from, index);
    return { day, uses: totals.get(day) ?? 0 };
  });
}

export function totalUses(rows: readonly UsageRow[]): number {
  return rows.reduce((sum, row) => sum + row.uses, 0);
}
