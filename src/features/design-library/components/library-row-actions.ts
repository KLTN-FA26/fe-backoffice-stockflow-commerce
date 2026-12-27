import { Copy, Download, Eye, EyeOff, FileUp, Pencil, Trash2 } from "lucide-react";

import { DESIGN_LIBRARY_LABELS as L, LIBRARY_SAMPLE_LABELS as S } from "@/constants";

import { nextLibraryStatus } from "@/features/design-library/lifecycle";

import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibraryEntry, LibraryItem, LibrarySample } from "@/features/design-library/types";

export interface LibraryRowHandlers {
  onEdit: (row: LibraryEntry) => void;
  onDuplicate: (sample: LibrarySample) => void;
  onReplace: (item: LibraryItem) => void;
  onDownload: (item: LibraryItem) => void;
  onToggle: (row: LibraryEntry) => void;
  onDelete: (row: LibraryEntry) => void;
}

/** Menu "⋯" của một mẫu: thiếu quyền thì mục vẫn hiện, khoá kèm lý do. Backend phải re-check quyền. */
export function libraryRowActions(
  row: LibraryEntry,
  can: LibraryActions,
  on: LibraryRowHandlers,
): RowAction[] {
  const create = can.create ? {} : { disabled: true, hint: L.createDenied };
  const update = can.update ? {} : { disabled: true, hint: L.updateDenied };
  const showing = nextLibraryStatus(row.status) === "ACTIVE";
  return [
    { label: L.edit, icon: Pencil, onSelect: () => on.onEdit(row), ...update },
    ...(row.kind === "SAMPLE"
      ? [{ label: S.duplicate, icon: Copy, onSelect: () => on.onDuplicate(row), ...create }]
      : []),
    // Mẫu chữ và mẫu ghép là dữ liệu soạn trên màn, không có file
    ...(row.kind === "BACKGROUND" || row.kind === "ELEMENT"
      ? [
          { label: L.replace, icon: FileUp, onSelect: () => on.onReplace(row), ...update },
          { label: L.download, icon: Download, onSelect: () => on.onDownload(row) },
        ]
      : []),
    {
      label: showing ? L.show : L.hide,
      icon: showing ? Eye : EyeOff,
      onSelect: () => on.onToggle(row),
      ...update,
    },
    {
      label: L.remove,
      icon: Trash2,
      danger: true,
      onSelect: () => on.onDelete(row),
      ...(can.remove ? {} : { disabled: true, hint: L.deleteDenied }),
    },
  ];
}
