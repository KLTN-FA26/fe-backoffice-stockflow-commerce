import { Download, Eye, EyeOff, FileUp, Pencil, Trash2 } from "lucide-react";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { nextLibraryStatus } from "@/features/design-library/lifecycle";

import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibraryItem, LibraryRow } from "@/features/design-library/types";

export interface LibraryRowHandlers {
  onEdit: (row: LibraryRow) => void;
  onReplace: (item: LibraryItem) => void;
  onDownload: (item: LibraryItem) => void;
  onToggle: (row: LibraryRow) => void;
  onDelete: (row: LibraryRow) => void;
}

/** Menu "⋯" của một mẫu: thiếu quyền thì mục vẫn hiện, khoá kèm lý do. Backend phải re-check quyền. */
export function libraryRowActions(
  row: LibraryRow,
  can: LibraryActions,
  on: LibraryRowHandlers,
): RowAction[] {
  const update = can.update ? {} : { disabled: true, hint: L.updateDenied };
  const showing = nextLibraryStatus(row.status) === "ACTIVE";
  return [
    { label: L.edit, icon: Pencil, onSelect: () => on.onEdit(row), ...update },
    // Mẫu chữ là dữ liệu soạn trên màn, không có file
    ...(row.kind === "TEXT"
      ? []
      : [
          { label: L.replace, icon: FileUp, onSelect: () => on.onReplace(row), ...update },
          { label: L.download, icon: Download, onSelect: () => on.onDownload(row) },
        ]),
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
