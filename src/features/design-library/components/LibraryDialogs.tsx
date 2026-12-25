"use client";

import { LibraryDeleteDialog } from "./LibraryDeleteDialog";
import { LibraryGroupsDialog } from "./LibraryGroupsDialog";
import { LibraryItemFormDialog } from "./LibraryItemFormDialog";
import { LibraryReplaceDialog } from "./LibraryReplaceDialog";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibraryGroup, LibraryItem } from "@/features/design-library/types";

export type LibraryDialog =
  { kind: "create" | "groups" } | { kind: "edit" | "replace" | "delete"; item: LibraryItem };

/**
 * Hộp thoại đang mở của trang. Mẫu lấy theo dòng mới nhất của danh sách: người khác vừa sửa thì danh sách tải lại và lần
 * lưu sau gửi `version` mới.
 */
export function LibraryDialogs({
  dialog,
  libraryKind,
  rows,
  groups,
  can,
  onDeleted,
  onClose,
}: {
  dialog: LibraryDialog | null;
  libraryKind: DesignLibraryKind;
  rows: readonly LibraryItem[];
  groups: readonly LibraryGroup[];
  can: LibraryActions;
  onDeleted: () => void;
  onClose: () => void;
}) {
  if (!dialog) return null;
  if (!("item" in dialog))
    return dialog.kind === "groups" ? (
      <LibraryGroupsDialog kind={libraryKind} groups={groups} can={can} onClose={onClose} />
    ) : (
      <LibraryItemFormDialog kind={libraryKind} item={null} groups={groups} onClose={onClose} />
    );
  const item = rows.find((row) => row.id === dialog.item.id) ?? dialog.item;
  if (dialog.kind === "edit")
    return <LibraryItemFormDialog kind={item.kind} item={item} groups={groups} onClose={onClose} />;
  if (dialog.kind === "replace") return <LibraryReplaceDialog item={item} onClose={onClose} />;
  return <LibraryDeleteDialog item={item} onDeleted={onDeleted} onClose={onClose} />;
}
