"use client";

import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { getLibrarySourceUrl } from "@/features/design-library/api";
import { libraryErrorMessage } from "@/features/design-library/errors";
import { nextLibraryStatus } from "@/features/design-library/lifecycle";
import { useSetLibraryItemStatus } from "@/features/design-library/mutations";

import { toast } from "@/components/shared/Toast";

import type { LibraryRowHandlers } from "./library-row-actions";
import type { LibraryDialog } from "./LibraryDialogs";

/** Việc của từng dòng: mở hộp thoại, sang màn soạn (mẫu chữ), tải file gốc, hiện / ẩn. */
export function useLibraryRowHandlers(
  openDialog: (dialog: LibraryDialog) => void,
): LibraryRowHandlers {
  const router = useRouter();
  const toggle = useSetLibraryItemStatus();
  const failed = (error: unknown) => toast.error(libraryErrorMessage(error));

  return {
    onEdit: (item) =>
      item.kind === "TEXT"
        ? router.push(ADMIN_ROUTES.designLibrary.textDetail(item.id))
        : openDialog({ kind: "edit", item }),
    onReplace: (item) => openDialog({ kind: "replace", item }),
    onDelete: (item) => openDialog({ kind: "delete", item }),
    onDownload: (item) => {
      getLibrarySourceUrl(item.id).then(
        (url) => window.open(url, "_blank", "noopener,noreferrer"),
        failed,
      );
    },
    onToggle: (item) => {
      const active = nextLibraryStatus(item.status) === "ACTIVE";
      toggle.mutate(
        { kind: item.kind, id: item.id, version: item.version, active },
        {
          onSuccess: () => toast.success(active ? L.shown(item.name) : L.hidden(item.name)),
          onError: failed,
        },
      );
    },
  };
}
