"use client";

import { useState } from "react";

import { PRINT_MATERIAL_PAGE_LABELS as M } from "@/constants";

import { printMaterialErrorMessage } from "@/features/print-method/errors";
import { useSetMaterialStatus } from "@/features/print-method/material-mutations";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/components/shared/Toast";

import type { PrintMaterial } from "@/lib/references/print-materials";

/** Ngừng / dùng lại chất liệu in. Ngừng: file 3D mới không dùng được nữa → nút đỏ. */
export function MaterialStatusDialog({
  material,
  onClose,
}: {
  material: PrintMaterial;
  onClose: () => void;
}) {
  const activate = material.status === "INACTIVE";
  const mutation = useSetMaterialStatus();
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !mutation.isPending && onClose()}
      title={M.statusTitle(activate)}
      description={M.statusDescription(activate)}
      confirmLabel={activate ? M.activate : M.deactivate}
      variant={activate ? "default" : "danger"}
      loading={mutation.isPending}
      closeOnConfirm={false}
      error={error}
      onConfirm={() =>
        mutation.mutate(
          { id: material.id, activate, version: material.version },
          {
            onSuccess: () => {
              toast.success(M.statusDone(activate));
              onClose();
            },
            onError: (failure) => setError(printMaterialErrorMessage(failure)),
          },
        )
      }
    />
  );
}
