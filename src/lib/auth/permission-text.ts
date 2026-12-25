/** Chữ tiếng Việt cho mã quyền `resource:ACTION`: câu ở trang 403, tên ở trang Phân quyền. Hàm thuần. */
import {
  PERMISSION_ACTION_LABELS,
  PERMISSION_GROUP_LABELS,
  PERMISSION_RESOURCE_LABELS,
} from "@/constants/labels-permission";

function nameOf(labels: Readonly<Record<string, string>>, key: string): string | undefined {
  return Object.hasOwn(labels, key) ? labels[key] : undefined;
}

/** "production-orders:VIEW_PAGE" → "Đơn sản xuất — mở trang"; resource lạ giữ mã gốc để quản trị tra được. */
export function describePermission(code: string): string {
  const [resource = code, action = ""] = code.split(":");
  const subject = nameOf(PERMISSION_RESOURCE_LABELS, resource) ?? resource;
  const verb = nameOf(PERMISSION_ACTION_LABELS, action);
  return verb ? `${subject} — ${verb}` : subject;
}

/** Tên nhóm quyền; nhóm BE mới thêm giữ tên BE gửi. */
export function permissionGroupName(serverName: string): string {
  return nameOf(PERMISSION_GROUP_LABELS, serverName) ?? serverName;
}

/** Tên đối tượng của quyền; mã BE mới thêm giữ tên BE gửi. */
export function permissionResourceName(code: string, serverName: string): string {
  return nameOf(PERMISSION_RESOURCE_LABELS, code) ?? serverName;
}

/** Tên hành động đứng một mình ("Mở trang"); hành động lạ giữ tên BE gửi. */
export function permissionActionName(action: string, serverName: string): string {
  const verb = nameOf(PERMISSION_ACTION_LABELS, action);
  return verb ? verb.charAt(0).toLocaleUpperCase("vi") + verb.slice(1) : serverName;
}
