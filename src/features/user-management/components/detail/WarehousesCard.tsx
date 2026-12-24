"use client";

import { useState } from "react";

import { Card } from "@/components/shared/Card";
import { Button } from "@/components/ui/button";
import { identityErrorMessage } from "@/lib/api/identity-errors";

import { USER_UI } from "../../constants";
import { useAssignWarehouses } from "../../mutations";
import { sameSet, toggleValue, userWarehouseLabels, warehouseBoundRoles } from "../../selectors";
import { Checklist } from "../Checklist";

import type { RoleOption } from "@/lib/references/role-options";
import type { ChecklistItem } from "../Checklist";
import type { UserDto } from "../../types";

interface WarehousesCardProps {
  user: UserDto;
  canEdit: boolean;
  /** `null` khi không có quyền đọc danh mục kho: chỉ hiện kho đang gán (tên từ `user.warehouses`), không sửa được. */
  items: readonly ChecklistItem[] | null;
  roles: readonly RoleOption[];
}

/** Kho làm việc: `PUT /users/{id}/warehouses` thay TOÀN BỘ tập kho. Có hiệu lực ở request kế tiếp của người dùng. */
export function WarehousesCard({ user, canEdit, items, roles }: WarehousesCardProps) {
  const mutation = useAssignWarehouses();
  const [draft, setDraft] = useState<{ version: number; ids: string[] }>({
    version: user.version,
    ids: user.warehouseIds,
  });
  // Bản tải lại (version mới) thay bản nháp, tránh gửi đè lên thay đổi của người khác.
  const current = draft.version === user.version ? draft.ids : user.warehouseIds;
  const dirty = !sameSet(current, user.warehouseIds);
  const bound = warehouseBoundRoles(user.roles, roles);

  return (
    <Card>
      <h2 className="text-ink-primary mb-3 text-sm font-semibold">{USER_UI.warehousesLabel}</h2>
      {items ? (
        <Checklist
          legend="Kho được phép thao tác"
          items={items}
          selected={current}
          disabled={!canEdit || mutation.isPending}
          onToggle={(id) => setDraft({ version: user.version, ids: toggleValue(current, id) })}
          emptyText={USER_UI.noWarehousesAtAll}
        />
      ) : (
        <AssignedWarehouses user={user} />
      )}
      {bound.length > 0 && current.length === 0 && (
        <p role="status" className="text-warning-ink mt-3 text-xs">
          Người dùng giữ vai trò chỉ thấy dữ liệu theo kho được gán nhưng chưa có kho nào — họ không
          truy cập được dữ liệu kho.
        </p>
      )}
      {canEdit && items && (
        <Button
          type="button"
          size="sm"
          className="mt-3"
          disabled={!dirty || mutation.isPending}
          onClick={() => mutation.mutate({ userId: user.userId, warehouseIds: current })}
        >
          {mutation.isPending ? USER_UI.saving : "Lưu kho"}
        </Button>
      )}
      {mutation.error && (
        <p role="alert" className="text-danger mt-3 text-[0.8125rem]">
          {identityErrorMessage(mutation.error)}
        </p>
      )}
    </Card>
  );
}

/** Kho đang gán, chỉ đọc: tên từ `UserResponse.warehouses` (BE #286); BE cũ → số kho. */
function AssignedWarehouses({ user }: { user: UserDto }) {
  const labels = userWarehouseLabels(user);
  if (!labels || labels.length === 0) {
    return (
      <p className="text-ink-secondary text-[0.8125rem]">
        {USER_UI.warehouseCount(user.warehouseIds.length)} đang được gán.{" "}
        {USER_UI.assignedWarehousesReadOnly}
      </p>
    );
  }
  return (
    <div className="text-[0.8125rem]">
      <ul aria-label={USER_UI.warehousesLabel} className="text-ink-primary space-y-1">
        {labels.map((label) => (
          <li key={label}>{label}</li>
        ))}
      </ul>
      <p className="text-ink-secondary mt-2">{USER_UI.assignedWarehousesReadOnly}</p>
    </div>
  );
}
