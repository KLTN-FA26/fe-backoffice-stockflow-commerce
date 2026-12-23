import { Download, Eye, EyeOff, FileUp, Pencil, Trash2 } from "lucide-react";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { nextLibraryStatus } from "@/features/design-library/lifecycle";

import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibraryItem } from "@/features/design-library/types";

export interface LibraryRowHandlers {
  onEdit: (item: LibraryItem) => void;
  onReplace: (item: LibraryItem) => void;
  onDownload: (item: LibraryItem) => void;
  onToggle: (item: LibraryItem) => void;
  onDelete: (item: LibraryItem) => void;
}

/** Menu "⋯" của một mẫu: thiếu quyền thì mục vẫn hiện, khoá kèm lý do. Backend phải re-check quyền. */
export function libraryRowActions(
  item: LibraryItem,
  can: LibraryActions,
  on: LibraryRowHandlers,
): RowAction[] {
  const update = can.update ? {} : { disabled: true, hint: L.updateDenied };
  const showing = nextLibraryStatus(item.status) === "ACTIVE";
  return [
    { label: L.edit, icon: Pencil, onSelect: () => on.onEdit(item), ...update },
    { label: L.replace, icon: FileUp, onSelect: () => on.onReplace(item), ...update },
    { label: L.download, icon: Download, onSelect: () => on.onDownload(item) },
    {
      label: showing ? L.show : L.hide,
      icon: showing ? Eye : EyeOff,
      onSelect: () => on.onToggle(item),
      ...update,
    },
    {
      label: L.remove,
      icon: Trash2,
      danger: true,
      onSelect: () => on.onDelete(item),
      ...(can.remove ? {} : { disabled: true, hint: L.deleteDenied }),
    },
  ];
}
