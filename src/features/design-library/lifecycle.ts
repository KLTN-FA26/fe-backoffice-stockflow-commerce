/**
 * Trạng thái mẫu (docs 12 §4.13, BR-27): mẫu mới đang ẩn; hiện / ẩn đổi qua lại, xoá được ở cả hai trạng thái vì thiết kế
 * khách đã làm giữ bản sao của hình. UI-only — Backend phải re-check (`design-library:CREATE / UPDATE / DELETE`).
 */

import { DESIGN_LIBRARY_PERMISSIONS } from "@/constants";

import type { DesignLibraryStatus } from "@/constants";
import type { PermissionCode } from "@/lib/auth/me-permissions";

export const LIBRARY_ITEM_TRANSITIONS: Readonly<
  Record<DesignLibraryStatus, readonly DesignLibraryStatus[]>
> = {
  INACTIVE: ["ACTIVE"],
  ACTIVE: ["INACTIVE"],
};

export interface LibraryActions {
  read: boolean;
  create: boolean;
  /** Sửa, thay file, hiện / ẩn, nhóm. */
  update: boolean;
  remove: boolean;
}

export function libraryActions(can: (code: PermissionCode) => boolean): LibraryActions {
  return {
    read: can(DESIGN_LIBRARY_PERMISSIONS.read),
    create: can(DESIGN_LIBRARY_PERMISSIONS.create),
    update: can(DESIGN_LIBRARY_PERMISSIONS.update),
    remove: can(DESIGN_LIBRARY_PERMISSIONS.delete),
  };
}

/** Mẫu đang ẩn thì nút là "Hiện", đang hiện thì nút là "Ẩn". */
export const nextLibraryStatus = (status: DesignLibraryStatus): DesignLibraryStatus =>
  LIBRARY_ITEM_TRANSITIONS[status][0] ?? status;
