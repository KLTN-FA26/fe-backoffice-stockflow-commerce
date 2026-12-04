/** Câu tiếng Việt cho một mã quyền `resource:ACTION` (trang 403, vòng kiểm 3 — P1). Hàm thuần. */
import { PERMISSION_ACTION_LABELS, PERMISSION_RESOURCE_LABELS } from "@/constants/permissions";

function isActionLabel(action: string): action is keyof typeof PERMISSION_ACTION_LABELS {
  return Object.hasOwn(PERMISSION_ACTION_LABELS, action);
}

/** "production-orders:VIEW_PAGE" → "Đơn sản xuất — mở trang"; resource lạ giữ mã gốc để quản trị tra được. */
export function describePermission(code: string): string {
  const [resource = code, action = ""] = code.split(":");
  const subject = PERMISSION_RESOURCE_LABELS[resource] ?? resource;
  return isActionLabel(action) ? `${subject} — ${PERMISSION_ACTION_LABELS[action]}` : subject;
}
