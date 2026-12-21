"use client";

import { useState } from "react";

import { PRINT_TYPE_LABELS as T } from "@/constants";

import { printTypeErrorMessage } from "@/features/print-method/errors";
import { useSetProductTypeStatus } from "@/features/print-method/product-type-mutations";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/components/shared/Toast";

import type { PrintProductType } from "@/features/print-method/types";

/** Bật / tắt loại sản phẩm in (FE-02 §B2). Tắt: không khớp nữa, kể cả quy cách gán tay → nút đỏ. */
export function TypeStatusDialog({
  type,
  onClose,
}: {
  type: PrintProductType;
  onClose: () => void;
}) {
  const activate = type.status === "INACTIVE";
  const mutation = useSetProductTypeStatus();
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => !next && !mutation.isPending && onClose()}
      title={T.statusTitle(activate)}
      description={T.statusDescription(activate)}
      confirmLabel={activate ? T.activate : T.deactivate}
      variant={activate ? "default" : "danger"}
      loading={mutation.isPending}
      closeOnConfirm={false}
      error={error}
      onConfirm={() =>
        mutation.mutate(
          { id: type.id, activate, version: type.version },
          {
            onSuccess: () => {
              toast.success(activate ? T.activated : T.deactivated);
              onClose();
            },
            onError: (failure) => setError(printTypeErrorMessage(failure)),
          },
        )
      }
    />
  );
}
