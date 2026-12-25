"use client";

import Link from "next/link";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";

import { Alert } from "@/components/shared/Alert";

/**
 * Giải thích việc System Admin phải làm trước (tạo tài khoản Tài xế / gán kho) ở màn Người dùng. Link chỉ hiện khi người
 * xem có `identity-users:READ` — bên gọi truyền `canSeeUsers` theo mã quyền, không theo vai trò.
 */
export function AssignWarehouseNotice({
  title,
  text,
  canSeeUsers,
}: {
  title: string;
  text: string;
  canSeeUsers: boolean;
}) {
  return (
    <Alert tone="info" title={title}>
      {text}{" "}
      {canSeeUsers && (
        <Link
          href={ADMIN_ROUTES.users.list}
          className="text-accent-text font-medium hover:underline"
        >
          {UI_LABELS.driver.form.openUsers}
        </Link>
      )}
    </Alert>
  );
}
