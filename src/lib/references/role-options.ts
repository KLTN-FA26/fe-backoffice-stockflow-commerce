/**
 * Danh mục vai trò cho module khác (ô gán vai trò, lọc người dùng theo vai trò — SCRUM-458).
 *
 * Đặt ở `lib/` để feature người dùng dùng mà không import feature phân quyền (feature-architecture).
 * BE `GET /identity/roles` cần `identity-roles:READ`; thiếu quyền này thì tắt query và UI chỉ hiện mã vai trò.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { ROLE_CODE_LABELS } from "@/constants";
import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

const roleOptionSchema = z.object({
  code: z.string().min(1),
  name: z.string(),
  description: z.string().nullish(),
  // BE `RoleResponse.system`: vai trò hệ thống không đổi tên / xoá được
  system: z.boolean().default(false),
  holderCount: z.number().int().nonnegative().default(0),
  dataScope: z.string().nullish(),
});

export type RoleOption = z.infer<typeof roleOptionSchema>;

export const roleOptionKeys = {
  all: ["references", "roles"] as const,
  list: () => [...roleOptionKeys.all, "list"] as const,
};

export async function fetchRoleOptions(signal?: AbortSignal): Promise<RoleOption[]> {
  const { data } = await api.get<unknown>("/identity/roles", { signal });
  return roleOptionSchema.array().parse(data);
}

export function useRoleOptions(enabled = true) {
  return useQuery({
    queryKey: roleOptionKeys.list(),
    queryFn: ({ signal }) => fetchRoleOptions(signal),
    enabled,
    ...QUERY_TIMES.master,
  });
}

/** Tên của một vai trò: vai trò hệ thống → tên tiếng Việt theo mã (BE trả tên tiếng Anh); vai trò tự tạo → tên đã đặt. */
export function roleName(role: { code: string; name: string; system: boolean }): string {
  return role.system ? (ROLE_CODE_LABELS[role.code] ?? role.name) : role.name;
}

/** Tên hiển thị của vai trò theo mã; không có trong danh mục (hoặc không đọc được danh mục) thì đọc từ chính mã. */
export function roleLabel(roles: readonly RoleOption[] | undefined, code: string): string {
  const role = roles?.find((item) => item.code === code);
  return role ? roleName(role) : roleDisplayName(code);
}

/**
 * Tên tiếng Việt của vai trò theo mã, không cần gọi API (menu tài khoản: mọi người đều xem được, kể cả khi
 * thiếu `identity-roles:READ`). Mã lạ → bỏ gạch dưới, viết hoa chữ đầu ("SHIFT_LEAD" → "Shift lead").
 */
export function roleDisplayName(code: string): string {
  const known = ROLE_CODE_LABELS[code];
  if (known) return known;
  const words = code.toLocaleLowerCase("vi").split("_").filter(Boolean).join(" ");
  return words ? words.charAt(0).toLocaleUpperCase("vi") + words.slice(1) : code;
}
