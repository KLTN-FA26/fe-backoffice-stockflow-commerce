"use client";

import { LibraryDeleteDialog } from "./LibraryDeleteDialog";
import { LibraryGroupsDialog } from "./LibraryGroupsDialog";
import { LibraryItemFormDialog } from "./LibraryItemFormDialog";
import { LibraryReplaceDialog } from "./LibraryReplaceDialog";

import type { DesignLibraryDrawingKind, DesignLibraryKind } from "@/constants";
import type { LibraryActions } from "@/features/design-library/lifecycle";
import type {
  LibraryEntry,
  LibraryGroup,
  LibraryItem,
  LibraryRow,
} from "@/features/design-library/types";

export type LibraryDialog =
  | { kind: "groups" }
  | { kind: "create"; of: DesignLibraryDrawingKind }
  | { kind: "edit" | "replace"; item: LibraryItem }
  | { kind: "delete"; item: LibraryEntry };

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
  rows: readonly LibraryRow[];
  groups: readonly LibraryGroup[];
  can: LibraryActions;
  onDeleted: () => void;
  onClose: () => void;
}) {
  if (!dialog) return null;
  if (dialog.kind === "groups")
    return <LibraryGroupsDialog kind={libraryKind} groups={groups} can={can} onClose={onClose} />;
  if (dialog.kind === "create")
    return <LibraryItemFormDialog kind={dialog.of} item={null} groups={groups} onClose={onClose} />;
  const item = rows.find((row) => row.id === dialog.item.id) ?? dialog.item;
  if (dialog.kind === "delete")
    return <LibraryDeleteDialog item={item} onDeleted={onDeleted} onClose={onClose} />;
  // Mẫu chữ và mẫu ghép sửa trên màn soạn, không mở hộp thoại này
  if (item.kind === "TEXT" || item.kind === "SAMPLE") return null;
  if (dialog.kind === "edit")
    return <LibraryItemFormDialog kind={item.kind} item={item} groups={groups} onClose={onClose} />;
  return <LibraryReplaceDialog item={item} onClose={onClose} />;
}
