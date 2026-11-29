/**
 * Hồ sơ công việc (work profile) — bố cục menu và trang "Việc của bạn" chọn theo **quyền đặc trưng** của người đăng nhập
 * (HOP-DONG-API-1 §E1, QUYET-DINH B7), không theo tên vai trò. Chỉ là cách trình bày: mọi mục, nút, số liệu vẫn gate theo
 * mã quyền và BE kiểm lại từng lệnh.
 *
 * Phần nền (F0-FE) chỉ gồm cách chọn hồ sơ để các màn (khách, hợp đồng, tiến độ đơn, hoá đơn…) đặt bộ lọc mặc định
 * giống nhau. Bố cục nhóm menu của từng hồ sơ và `resolveNav` do phần menu bổ sung vào file này.
 */

import { useCallback, useMemo, useSyncExternalStore } from "react";

import { QUOTE_PERMISSIONS, QUOTE_PRICE_APPROVAL_PERMISSIONS, STORAGE_KEYS } from "@/constants";
import { PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";
import { useAuthStore } from "@/lib/auth/auth-store";
import { usePermissionChecker } from "@/lib/auth/components/Can";
import { useMyPermissions } from "@/lib/auth/me-permissions";

import type { PermissionCode } from "@/lib/auth/me-permissions";

export type WorkProfileKey = "sales" | "sales-lead" | "finance";
/** `all` = "Tất cả chức năng": danh mục `NAV_GROUPS` đầy đủ, bố cục mặc định. */
export type WorkProfileChoice = WorkProfileKey | "all";

/** Thứ tự cố định của các hồ sơ (ô chuyển bố cục liệt kê theo thứ tự này). */
export const WORK_PROFILE_KEYS: readonly WorkProfileKey[] = ["sales", "sales-lead", "finance"];

/**
 * Quyền đặc trưng của từng hồ sơ (§E1): lập báo giá = làm kinh doanh; duyệt giá báo giá = quản lý kinh doanh; lập phiếu
 * thu = kế toán. Một mã quyền đổi vai trò nào giữ nó trên màn Phân quyền là bố cục đi theo, không sửa code.
 */
export const WORK_PROFILE_MARKERS: Record<WorkProfileKey, PermissionCode> = {
  sales: QUOTE_PERMISSIONS.create,
  "sales-lead": QUOTE_PRICE_APPROVAL_PERMISSIONS.approve,
  finance: PAYMENT_RECEIPT_PERMISSIONS.create,
};

const CHOICES: readonly WorkProfileChoice[] = [...WORK_PROFILE_KEYS, "all"];
/** Báo cho mọi nơi đang đọc hồ sơ (sidebar, trang chủ, danh sách) khi người dùng đổi bố cục trong cùng tab. */
const CHANGE_EVENT = "stockflow:work-profile-change";

/** Các hồ sơ mà người dùng giữ quyền đặc trưng, theo `WORK_PROFILE_KEYS`. */
export function matchingWorkProfiles(can: (code: PermissionCode) => boolean): WorkProfileKey[] {
  return WORK_PROFILE_KEYS.filter((key) => can(WORK_PROFILE_MARKERS[key]));
}

/**
 * Hồ sơ đang dùng (§E1): đúng một hồ sơ khớp → hồ sơ đó; không khớp → `all`; nhiều hồ sơ khớp → lựa chọn đã lưu nếu
 * còn hợp lệ (một hồ sơ đang khớp hoặc `all`), không thì `all`.
 */
export function resolveWorkProfile(
  matching: readonly WorkProfileKey[],
  stored: string | null,
): WorkProfileChoice {
  if (matching.length === 1) return matching[0];
  if (matching.length === 0) return "all";
  if (stored === "all") return "all";
  return matching.find((key) => key === stored) ?? "all";
}

/** Khoá localStorage theo người dùng: `stockflow.work-profile:<userId>`. */
export function workProfileStorageKey(userId: string): string {
  return `${STORAGE_KEYS.workProfile}:${userId}`;
}

/** Đọc lựa chọn đã lưu; trình duyệt chặn bộ nhớ hoặc giá trị lạ → `null` (về mặc định). */
export function readStoredWorkProfile(userId: string): WorkProfileChoice | null {
  try {
    const value = window.localStorage.getItem(workProfileStorageKey(userId));
    return CHOICES.find((choice) => choice === value) ?? null;
  } catch {
    return null;
  }
}

/** Lưu lựa chọn của người dùng (tiện ích theo trình duyệt — lỗi bộ nhớ thì bỏ qua, bố cục vẫn đổi trong phiên). */
export function storeWorkProfile(userId: string, choice: WorkProfileChoice): void {
  try {
    window.localStorage.setItem(workProfileStorageKey(userId), choice);
  } catch {
    // Không lưu được (chế độ riêng tư, bộ nhớ bị chặn): vẫn báo đổi để màn hiện tại theo lựa chọn mới.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export interface WorkProfileState {
  /** Hồ sơ đang dùng; `undefined` khi quyền chưa tải xong — chưa đặt bộ lọc mặc định để khỏi nháy. */
  profile: WorkProfileChoice | undefined;
  /** Các hồ sơ người dùng khớp (≥ 2 thì hiện ô chuyển bố cục). */
  matching: readonly WorkProfileKey[];
  /** Đổi bố cục (chỉ có tác dụng khi khớp nhiều hồ sơ). */
  setProfile: (choice: WorkProfileChoice) => void;
}

/** Hồ sơ công việc của người đang đăng nhập — dùng chung cho sidebar, trang "Việc của bạn" và bộ lọc mặc định. */
export function useWorkProfile(): WorkProfileState {
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const { isSuccess } = useMyPermissions();
  const can = usePermissionChecker();
  const stored = useSyncExternalStore(
    subscribe,
    () => (userId ? readStoredWorkProfile(userId) : null),
    () => null,
  );
  const matching = useMemo(() => (isSuccess ? matchingWorkProfiles(can) : []), [can, isSuccess]);
  const setProfile = useCallback(
    (choice: WorkProfileChoice) => {
      if (userId) storeWorkProfile(userId, choice);
    },
    [userId],
  );
  return {
    profile: isSuccess ? resolveWorkProfile(matching, stored) : undefined,
    matching,
    setProfile,
  };
}
