"use client";

import { useState } from "react";

import { FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { cartonCheckErrorMessage } from "@/features/fulfillment/carton-check-errors";
import { useHandOverCartonCheck } from "@/features/fulfillment/carton-check-mutations";
import { assignInputSchema } from "@/features/fulfillment/input-schemas";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { AssigneeSelect } from "../assign/AssigneeSelect";

import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const L = UI_LABELS.cartonCheck.handOver;

/**
 * Quản lý kho giao phiên kiểm thùng đang làm cho nhân viên kho khác (docs 08 BR-12). Danh sách người nhận là danh sách
 * người nhận task của kho (`GET /fulfillment/assignees`, cần `fulfillment-task-assignment:UPDATE` — quản lý kho có cả hai
 * quyền). UI-only — Backend phải re-check (`fulfillment-packing-assignment:UPDATE`, người nhận thuộc kho).
 */
export function HandOverDialog({
  session,
  onClose,
}: {
  session: CartonCheckSession;
  onClose: () => void;
}) {
  const canListAssignees = useCan(FULFILLMENT_TASK_ASSIGNMENT_PERMISSIONS.update);
  const handOver = useHandOverCartonCheck();
  const [assignedUserId, setAssignedUserId] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const holder = assignedUserId !== "" && assignedUserId === session.startedBy;

  const submit = () => {
    const parsed = assignInputSchema.safeParse({ assignedUserId });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }
    handOver.mutate(
      { taskId: session.taskId, assignedUserId: parsed.data.assignedUserId },
      {
        onSuccess: onClose,
        onError: (error) => setServerError(cartonCheckErrorMessage(error)),
      },
    );
  };

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <FormDialogBody
        title={L.title}
        description={L.description}
        submitLabel={L.submit}
        canSubmit={canListAssignees && !holder}
        isPending={handOver.isPending}
        error={serverError}
        onSubmit={submit}
        onCancel={onClose}
      >
        <AssigneeSelect
          autoFocus
          canAssign={canListAssignees}
          warehouseId={session.warehouseId}
          value={assignedUserId}
          currentUserId={session.startedBy}
          error={fieldError ?? (holder ? L.alreadyHolds : undefined)}
          onChange={(userId) => {
            setAssignedUserId(userId);
            setFieldError(undefined);
            setServerError(null);
          }}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
