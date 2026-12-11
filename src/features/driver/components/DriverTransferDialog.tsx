"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { UI_LABELS } from "@/constants";
import { warehouseOptionLabel } from "@/lib/references/warehouse-options";

import { driverErrorMessage } from "@/features/driver/errors";
import { driverTransferSchema } from "@/features/driver/input-schemas";
import { useTransferDriver } from "@/features/driver/mutations";
import { driverDisplayName, driverWarehouseLabel } from "@/features/driver/selectors";

import { fieldA11y, FORM_INPUT_CLASS, FormField } from "@/components/shared/FormField";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { OptionCombobox } from "@/components/shared/OptionCombobox";
import { Textarea } from "@/components/ui/textarea";

import { AssignWarehouseNotice } from "./AssignWarehouseNotice";

import type { Driver, DriverTransferInput } from "@/features/driver/types";
import type { WarehouseOption } from "@/lib/references/warehouse-options";

const L = UI_LABELS.driver;
const T = L.transferForm;

/**
 * Chuyển hồ sơ tài xế sang kho khác (kế hoạch P1 q5, giống xe): Quản lý kho của kho hiện tại chọn kho đích và ghi lý do.
 * Chỉ liệt kê kho đang hoạt động trong `assignedWarehouseIds` (trừ kho hiện tại); không còn kho nào → khoá nút và nhắc
 * System Admin gán kho trước. Backend phải re-check — DRIVER_WAREHOUSE_NOT_ASSIGNED vẫn map sang câu tiếng Việt.
 */
export function DriverTransferDialog({
  driver,
  warehouses,
  canSeeUsers,
  onClose,
}: {
  driver: Driver;
  /** Kho chuyển tới được: đang hoạt động, đã gán cho tài khoản, bỏ kho hiện tại (`transferTargets`). */
  warehouses: readonly WarehouseOption[];
  canSeeUsers: boolean;
  onClose: () => void;
}) {
  const noTargets = warehouses.length === 0;
  const mutation = useTransferDriver();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<DriverTransferInput>({
    resolver: zodResolver(driverTransferSchema(driver.warehouseId)),
    mode: "onChange",
    defaultValues: { toWarehouseId: "", reason: "" },
  });
  const toId = useWatch({ control: form.control, name: "toWarehouseId" });
  const to = warehouses.find((w) => w.warehouseId === toId);
  const errors = form.formState.errors;
  const submit = form.handleSubmit((values) =>
    mutation.mutate(
      { driver, toWarehouseId: values.toWarehouseId, reason: values.reason },
      { onSuccess: onClose, onError: (e: unknown) => setError(driverErrorMessage(e)) },
    ),
  );
  const from = driverWarehouseLabel(driver);
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()}>
      <FormDialogBody
        title={`${T.title} — ${driverDisplayName(driver)}`}
        description={T.description}
        submitLabel={T.submit}
        canSubmit={!noTargets && form.formState.isValid}
        isPending={mutation.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <p className="text-ink-secondary text-[0.8125rem]">
          {T.from}: <span className="text-ink-primary font-medium">{from}</span>
        </p>
        {noTargets && (
          <AssignWarehouseNotice
            title={T.noTargetsTitle}
            text={T.noTargets}
            canSeeUsers={canSeeUsers}
          />
        )}
        <FormField
          id="driver-to"
          label={L.field.toWarehouseId}
          required
          error={errors.toWarehouseId?.message}
        >
          <OptionCombobox
            id="driver-to"
            openOnClick
            disabled={noTargets}
            text={{
              ariaLabel: L.field.toWarehouseId,
              placeholder: L.form.warehousePlaceholder,
              search: L.filter.warehouseSearch,
              loading: L.filter.loading,
              empty: L.filter.empty,
              failed: L.loadFailedTitle,
              retry: UI_LABELS.common.retry,
            }}
            displayValue={to ? warehouseOptionLabel(to) : ""}
            options={warehouses.map((w) => ({
              value: w.warehouseId,
              label: warehouseOptionLabel(w),
            }))}
            onSelect={(value) =>
              form.setValue("toWarehouseId", value, { shouldDirty: true, shouldValidate: true })
            }
            hasError={Boolean(errors.toWarehouseId)}
          />
        </FormField>
        <FormField
          id="driver-reason"
          label={L.field.reason}
          required
          error={errors.reason?.message}
        >
          <Textarea
            {...fieldA11y("driver-reason", errors.reason?.message)}
            {...form.register("reason")}
            rows={3}
            className={FORM_INPUT_CLASS.replace("h-9", "min-h-20")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}
