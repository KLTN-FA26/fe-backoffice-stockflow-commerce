import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { roleLabel } from "@/lib/references/role-options";

import { CELL, StackText } from "@/components/shared/column-helpers";

import { USER_UI } from "../../constants";
import { userDisplayName, userWarehouseLabels } from "../../selectors";
import { UserStatusBadge } from "../UserStatusBadge";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RoleOption } from "@/lib/references/role-options";
import type { UserDto } from "../../types";

interface ColumnContext {
  roles: readonly RoleOption[];
}

const VISIBLE_WAREHOUSES = 2;

/** Tên kho lấy từ `UserResponse.warehouses` (BE #286) — không tải danh mục kho chỉ để hiển thị. */
function warehouseCell(user: UserDto) {
  if (user.warehouseIds.length === 0) {
    return <span className="text-ink-tertiary">{USER_UI.noWarehouse}</span>;
  }
  const labels = userWarehouseLabels(user);
  if (!labels) return USER_UI.warehouseCount(user.warehouseIds.length);
  const extra = labels.length - VISIBLE_WAREHOUSES;
  return (
    <span title={labels.join(", ")}>
      {labels.slice(0, VISIBLE_WAREHOUSES).join(", ")}
      {extra > 0 && ` +${extra}`}
    </span>
  );
}

export function buildUserColumns({ roles }: ColumnContext): ColumnDef<UserDto>[] {
  return [
    {
      key: "username",
      header: USER_UI.usernameLabel,
      sortable: true,
      cell: (user) => (
        <Link
          href={ADMIN_ROUTES.users.detail(user.userId)}
          onClick={(event) => event.stopPropagation()}
          className="text-accent-text text-[0.8125rem] font-medium hover:underline"
        >
          {user.username}
        </Link>
      ),
    },
    {
      key: "fullName",
      header: USER_UI.fullNameLabel,
      sortable: true,
      cell: (user) => <StackText main={userDisplayName(user)} sub={user.email} />,
    },
    {
      key: "status",
      header: USER_UI.statusLabel,
      sortable: true,
      // SCRUM-474 LOCK-REASON: why the account was last locked / unlocked / disabled / enabled
      cell: (user) => (
        <StackText
          main={<UserStatusBadge status={user.status} />}
          sub={
            user.latestStatusChange && (
              <span
                title={`${USER_UI.reasonColumn}: ${user.latestStatusChange.reason}`}
                className="block max-w-48 truncate"
              >
                {user.latestStatusChange.reason}
              </span>
            )
          }
        />
      ),
    },
    {
      key: "roles",
      header: USER_UI.rolesLabel,
      cell: (user) =>
        user.roles.length === 0 ? (
          <span className="text-ink-tertiary">{USER_UI.noRoles}</span>
        ) : (
          user.roles.map((code) => roleLabel(roles, code)).join(", ")
        ),
    },
    {
      key: "warehouses",
      header: USER_UI.warehousesShort,
      cell: (user) => warehouseCell(user),
    },
    {
      key: "lastLoginAt",
      header: USER_UI.lastLoginLabel,
      sortable: true,
      cell: (user) =>
        user.lastLoginAt ? (
          <span className={CELL.date}>{formatDateTime(user.lastLoginAt)}</span>
        ) : (
          <span className="text-ink-tertiary">{USER_UI.neverSignedIn}</span>
        ),
    },
  ];
}
