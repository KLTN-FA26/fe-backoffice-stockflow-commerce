"use client";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { driverOptionsOf, vehicleOptionsOf } from "@/features/shipping/assignment-selectors";
import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Textarea } from "@/components/ui/textarea";

import { LoadVehicleSpec } from "../ftl/LoadVehicleSpec";
import { useAssignmentForm } from "./useAssignmentForm";

import type { CandidateOption } from "@/features/shipping/assignment-selectors";
import type { Load } from "@/features/shipping/types";

const D = UI_LABELS.shipping.assignment.dialog;

/**
 * Phân xe & tài xế / đổi xe, tài xế (hợp đồng P2 `POST loads/{id}/assignment`; docs 09 §4.2 bước 6, BR-42, BR-49). Khối chỉ đọc
 * loại xe, thùng xe (mm), tải trọng của kế hoạch; chọn xe và tài xế của kho từ danh mục (ứng viên đang ở chuyến khác hiện mờ
 * "Đang ở chuyến …", không chọn được); ghi chú tuỳ chọn. Không có ô giá / biển số / tài xế gõ tự do. Backend phải re-check.
 */
export function AssignmentDialog({
  load,
  mode,
  onClose,
}: {
  load: Load;
  mode: "assign" | "reassign";
  onClose: () => void;
}) {
  const state = useAssignmentForm(load, mode, onClose);
  const { form, options, mutation, vehicleId, driverUserId } = state;
  const data = options.data;
  const vehicles = vehicleOptionsOf(data?.vehicles ?? [], load.loadId);
  const drivers = driverOptionsOf(data?.drivers ?? [], load.loadId);
  const errors = form.formState.errors;
  const close = () => !mutation.isPending && onClose();
  const text = (label: string, placeholder: string, empty: string) => ({
    ariaLabel: label,
    placeholder,
    search: placeholder,
    loading: D.loading,
    empty,
    failed: D.loadFailed,
    retry: D.retry,
  });
  const shown = (list: readonly CandidateOption[], id: string, fallback?: string | null) =>
    list.find((option) => option.value === id)?.label ?? (id && fallback ? fallback : "");
  const spec = data?.vehicleType ?? load.vehicle;

  return (
    <FormDialog open onOpenChange={(next) => !next && close()}>
      <FormDialogBody
        title={`${mode === "assign" ? D.title : D.reassignTitle} · ${load.code}`}
        description={D.description}
        submitLabel={D.submit}
        canSubmit={form.formState.isValid}
        isPending={mutation.isPending}
        error={state.serverError}
        onSubmit={() => void state.submit()}
        onCancel={close}
      >
        {spec && (
          <div className="border-border-default bg-bg-subtle rounded-[var(--r-sm)] border p-3">
            <p className="text-ink-secondary mb-2 text-xs font-medium">{D.planVehicle}</p>
            <LoadVehicleSpec load={{ vehicle: spec }} />
            <p className="text-ink-tertiary mt-2 text-xs">{D.planVehicleHint}</p>
          </div>
        )}
        <FormField id="assign-vehicle" label={D.vehicle} required error={errors.vehicleId?.message}>
          <OptionCombobox
            id="assign-vehicle"
            openOnClick
            text={text(D.vehicle, D.vehiclePlaceholder, vehicles.length ? D.noMatch : D.noVehicles)}
            displayValue={shown(vehicles, vehicleId, load.assignedVehicle?.plate)}
            options={vehicles}
            loading={options.isPending}
            failed={options.isError}
            onRetry={() => void options.refetch()}
            onSelect={(value) => state.pick("vehicleId", value)}
            hasError={!!errors.vehicleId}
          />
        </FormField>
        <FormField
          id="assign-driver"
          label={D.driver}
          required
          error={errors.driverUserId?.message}
        >
          <OptionCombobox
            id="assign-driver"
            openOnClick
            text={text(D.driver, D.driverPlaceholder, drivers.length ? D.noMatch : D.noDrivers)}
            displayValue={shown(drivers, driverUserId, load.assignedDriver?.name)}
            options={drivers}
            loading={options.isPending}
            failed={options.isError}
            onRetry={() => void options.refetch()}
            onSelect={(value) => state.pick("driverUserId", value)}
            hasError={!!errors.driverUserId}
          />
        </FormField>
        <FormField id="assign-note" label={D.note} error={errors.note?.message}>
          <Textarea
            {...fieldA11y("assign-note", errors.note?.message)}
            {...form.register("note")}
            rows={2}
            maxLength={SHIPPING_LIMITS.assignmentNoteMax}
            className={FORM_INPUT_CLASS.replace("h-9", "min-h-16")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
