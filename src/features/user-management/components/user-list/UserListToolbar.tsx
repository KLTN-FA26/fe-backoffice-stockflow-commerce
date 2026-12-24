"use client";

import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";
import { UI_LABELS, USER_STATUSES } from "@/constants";
import { roleLabel, roleName } from "@/lib/references/role-options";
import { statusLabelVi } from "@/lib/status-map";

import { USER_UI } from "../../constants";

import type { RoleOption } from "@/lib/references/role-options";
import type { UserStatus } from "../../types";
import type { UserListState } from "./useUserListState";

const STATUS_OPTIONS = USER_STATUSES.map((value) => ({
  value,
  label: statusLabelVi(value) ?? value,
}));

/**
 * Toolbar data-table Mode A: tìm kiếm, bảng "Bộ lọc" với vai trò (ẩn khi không đọc được danh mục vai trò) và trạng
 * thái — BE nhận MỘT giá trị cho mỗi ô nên là chọn một — và thanh cấu hình.
 */
export function UserListToolbar({
  s,
  roles,
}: {
  s: UserListState;
  roles: readonly RoleOption[] | null;
}) {
  const { filters, status } = s;
  const statusText = status ? (statusLabelVi(status) ?? status) : USER_UI.allStatuses;
  return (
    <ListToolbar<UserStatus, string, string>
      search={filters.q}
      onSearchChange={(value) => void filters.setQ(value)}
      searchPlaceholder={USER_UI.searchPlaceholder}
      statusOptions={STATUS_OPTIONS}
      selectedStatuses={status ? [status] : []}
      onToggleStatus={(value) => s.setStatus(status === value ? undefined : value)}
      onClearStatuses={() => s.setStatus(undefined)}
      hasStatusFilter={status !== undefined}
      filterPanel={
        roles && (
          <ListFilterColumn
            title={USER_UI.rolesLabel}
            searchPlaceholder={USER_UI.roleSearch}
            emptyText={USER_UI.roleEmpty}
            options={roles.map((role) => ({ value: role.code, label: roleName(role) }))}
            isChecked={(value) => value === s.role}
            onSelect={(value) => s.setRole(value === s.role ? "" : value)}
          />
        )
      }
      hasPanelFilter={s.role !== ""}
      onClearPanelFilters={() => s.setRole("")}
      summaryItems={[
        {
          label: USER_UI.summarySearch,
          value: filters.q || UI_LABELS.common.notEntered,
          active: filters.q !== "",
          onClear: () => void filters.setQ(""),
        },
        {
          label: USER_UI.statusLabel,
          value: statusText,
          active: status !== undefined,
          onClear: () => s.setStatus(undefined),
        },
        {
          label: USER_UI.rolesLabel,
          value: s.role ? roleLabel(roles ?? undefined, s.role) : USER_UI.allRoles,
          active: s.role !== "",
          onClear: () => s.setRole(""),
        },
      ]}
      onResetAll={s.resetAll}
      resetDisabled={!s.hasFilters}
    />
  );
}
