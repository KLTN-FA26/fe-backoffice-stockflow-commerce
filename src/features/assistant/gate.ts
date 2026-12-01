"use client";

import { useAuthStore } from "@/lib/auth/auth-store";
import { usePermissionChecker } from "@/lib/auth/components/Can";

import { useAssistantUi } from "@/providers/app-providers";

import type { PermissionCode } from "@/lib/auth/me-permissions";

/**
 * Cổng của mọi khối / trang trợ lý: cờ `ASSISTANT_UI` bật VÀ người dùng giữ đủ mã quyền. Gate TRƯỚC khi gọi API — cờ tắt
 * hay thiếu quyền thì không có lệnh mạng nào. Chỉ là UX: Backend phải re-check (mỗi endpoint có `@RequiresPermission`).
 */
export function useAssistantGate(...permissions: readonly PermissionCode[]): boolean {
  const flagOn = useAssistantUi();
  const authenticated = useAuthStore((state) => state.status === "authenticated");
  const can = usePermissionChecker();
  return flagOn && authenticated && permissions.every((code) => can(code));
}
