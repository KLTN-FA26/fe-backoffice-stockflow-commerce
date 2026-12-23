"use client";

import { WORKSHOP_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format/number";

import { workshopErrorMessage } from "@/features/workshop/errors";
import { statusChangeOf } from "@/features/workshop/lifecycle";
import { useActivateWorkshop, useDeactivateWorkshop } from "@/features/workshop/mutations";
import { useWorkshop } from "@/features/workshop/queries";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

import type { Workshop } from "@/features/workshop/types";

const S = WORKSHOP_LABELS.status;

/**
 * Ngừng dùng / dùng lại một xưởng. Trước khi ngừng dùng hiện việc xưởng đang có (`usage`, chỉ chi tiết trả): BE không chặn,
 * việc đang làm vẫn tiếp tục. `version` lấy từ chi tiết vừa đọc nên sau 409 thì lần bấm sau dùng số mới.
 */
export function WorkshopStatusDialog({
  workshop,
  onClose,
}: {
  workshop: Workshop;
  onClose: () => void;
}) {
  const deactivate = useDeactivateWorkshop();
  const activate = useActivateWorkshop();
  const detail = useWorkshop(workshop.id);
  // Chốt việc sẽ làm từ dòng đã bấm: chi tiết tải lại giữa chừng không được đổi nghĩa nút xác nhận.
  const stopping = statusChangeOf(workshop) === "deactivate";
  const mutation = stopping ? deactivate : activate;
  const usage = detail.data?.usage;

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={stopping ? S.deactivateTitle(workshop.name) : S.activateTitle(workshop.name)}
      description={stopping ? S.deactivateDescription : S.activateDescription}
      confirmLabel={stopping ? WORKSHOP_LABELS.deactivate : WORKSHOP_LABELS.activate}
      variant={stopping ? "danger" : "default"}
      loading={mutation.isPending}
      closeOnConfirm={false}
      error={mutation.isError ? workshopErrorMessage(mutation.error) : undefined}
      onConfirm={() =>
        mutation.mutate(
          { id: workshop.id, version: detail.data?.version ?? workshop.version },
          { onSuccess: onClose },
        )
      }
    >
      {stopping && usage && (
        <dl aria-label={S.usage} className="space-y-1 text-[0.8125rem]">
          <Fact label={S.draftProductionOrders} value={usage.draftProductionOrders} />
          <Fact label={S.openProductionOrders} value={usage.openProductionOrders} />
          <Fact label={S.plateSets} value={usage.plateSets} />
        </dl>
      )}
      {stopping && detail.isError && (
        <p className="text-ink-tertiary text-[0.8125rem]">{S.usageFailed}</p>
      )}
    </ConfirmDialog>
  );
}

function Fact({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-ink-primary tabular-nums">{formatNumber(value)}</dd>
    </div>
  );
}
