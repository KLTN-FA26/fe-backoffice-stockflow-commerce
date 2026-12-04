import { PRODUCTION_LABELS } from "@/constants";

const L = PRODUCTION_LABELS.detail;

/**
 * Người thao tác: "Bạn" khi là người đang đăng nhập; còn lại tên BE kèm sẵn (#286 `xxxByName`); BE cũ không kèm tên →
 * mã nhân viên rút gọn.
 */
export function actorLabel(
  id: string | null | undefined,
  me: string | null | undefined,
  name?: string | null,
): string {
  if (!id) return name || L.system;
  if (id === me) return L.you;
  return name || L.userShort(id);
}
