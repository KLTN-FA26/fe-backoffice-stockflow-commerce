"use client";

import { useState } from "react";

import { UI_LABELS } from "@/constants";
import { toLocalDateTime } from "@/lib/format";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { remainingMilestones } from "@/features/shipping/ftl-selectors";
import { useRecordTrackingMilestone } from "@/features/shipping/ftl-mutations";
import { localInstant } from "@/features/shipping/local-time";
import { milestoneTimeProblem } from "@/features/shipping/milestone-time";
import { DateTimePicker } from "@/components/shared/DateTimePicker";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Label } from "@/components/ui/label";

import { FieldError } from "../primitives";
import { ChoiceGroup } from "./ChoiceGroup";

import type { TrackingMilestoneCode } from "@/constants";
import type { Load } from "@/features/shipping/types";

const M = UI_LABELS.shipping.ftl.milestones;

/**
 * Ghi một mốc hành trình bên vận chuyển vừa báo (BE `POST loads/{id}/tracking-milestones`, docs 09 §4.5): chọn mốc còn chưa ghi và
 * thời điểm bên vận chuyển báo (mặc định lúc mở hộp thoại; không trước lúc xe rời kho, không ở tương lai). Mỗi mốc ghi một lần, không
 * sửa / xoá — nói rõ ngay trong hộp thoại. Lỗi 400 / 409 của BE hiện inline.
 */
export function MilestoneDialog({ load, onClose }: { load: Load; onClose: () => void }) {
  const record = useRecordTrackingMilestone({ onSuccess: onClose });
  const available = remainingMilestones(load);
  const [milestone, setMilestone] = useState<TrackingMilestoneCode | undefined>(available[0]);
  const [local, setLocal] = useState(() => toLocalDateTime());
  const [serverError, setServerError] = useState<string | null>(null);
  const problem = milestoneTimeProblem(local, { dispatchedAt: load.dispatchedAt });
  const reportedAt = localInstant(local);

  const submit = () => {
    if (!milestone || !reportedAt || problem) return;
    setServerError(null);
    record.mutate(
      { loadId: load.loadId, milestone, reportedAt },
      {
        onError: (error) => setServerError(shippingErrorMessage(error)),
      },
    );
  };

  return (
    <FormDialog open onOpenChange={(next) => !next && !record.isPending && onClose()}>
      <FormDialogBody
        title={`${M.dialogTitle} · ${load.code}`}
        description={M.dialogDescription}
        submitLabel={M.submit}
        canSubmit={!!milestone && !problem}
        isPending={record.isPending}
        error={serverError}
        onSubmit={submit}
        onCancel={() => !record.isPending && onClose()}
      >
        <div>
          <p className="text-ink-secondary mb-1 block text-xs font-medium">
            {M.milestone} <span className="text-danger">*</span>
          </p>
          <ChoiceGroup
            id="milestone-kind"
            label={M.milestone}
            value={milestone}
            onChange={(next) => {
              setMilestone(next);
              setServerError(null);
            }}
            options={available.map((value) => ({ value, label: M.name[value] }))}
          />
        </div>
        <div>
          <Label
            htmlFor="milestone-reported-at"
            className="text-ink-secondary mb-1 block text-xs font-medium"
          >
            {M.reportedAtField} <span className="text-danger">*</span>
          </Label>
          <DateTimePicker
            id="milestone-reported-at"
            value={local}
            min={load.dispatchedAt ? toLocalDateTime(load.dispatchedAt) : undefined}
            max={toLocalDateTime()}
            onChange={(next) => {
              setLocal(next);
              setServerError(null);
            }}
            showReason={false}
            aria-invalid={problem ? true : undefined}
            className="h-8"
          />
          <FieldError>{problem ?? undefined}</FieldError>
        </div>
      </FormDialogBody>
    </FormDialog>
  );
}
