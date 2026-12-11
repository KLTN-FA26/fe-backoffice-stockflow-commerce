"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { driverErrorMessage, driverFieldMessage } from "@/features/driver/errors";
import { driverCreateSchema } from "@/features/driver/input-schemas";
import { useCreateDriver, useUpdateDriver } from "@/features/driver/mutations";
import { driverDisplayName, driverWarehouseLabel } from "@/features/driver/selectors";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { DriverAccountFields } from "./DriverAccountFields";
import { DriverProfileFields } from "./DriverProfileFields";

import type { DriverWarehouseOptions } from "./DriverAccountFields";
import type { Driver, DriverCreateInput, DriverCreateValues } from "@/features/driver/types";

const L = UI_LABELS.driver;
const F = L.form;
const SERVER_FIELDS = ["warehouseId", "userId", "licenseClass", "phone", "note"] as const;

const valuesOf = (d: Driver): DriverCreateInput => ({
  warehouseId: d.warehouseId,
  userId: d.userId,
  licenseClass: d.licenseClass,
  phone: d.phone,
  note: d.note ?? "",
});

/**
 * Gắn hồ sơ tài xế (BE `POST /fulfillment/drivers`) hoặc sửa hồ sơ (`PUT`, chỉ hạng bằng / điện thoại / ghi chú — không
 * đổi tài khoản, không đổi kho). Kho mặc định là kho đang lọc (hoặc kho duy nhất được chọn). Lỗi BE map về đúng ô.
 */
export function DriverFormDialog({
  driver,
  defaultWarehouseId,
  options,
  canSeeUsers,
  onClose,
}: {
  driver?: Driver;
  defaultWarehouseId?: string;
  options: DriverWarehouseOptions;
  canSeeUsers: boolean;
  onClose: () => void;
}) {
  const create = useCreateDriver();
  const update = useUpdateDriver();
  const [serverError, setServerError] = useState<string | null>(null);
  const onlyWarehouse = options.warehouses.length === 1 ? options.warehouses[0]?.warehouseId : "";
  const form = useForm<DriverCreateInput, unknown, DriverCreateValues>({
    resolver: zodResolver(driverCreateSchema),
    mode: "onChange",
    defaultValues: driver
      ? valuesOf(driver)
      : {
          warehouseId: defaultWarehouseId ?? onlyWarehouse ?? "",
          userId: "",
          licenseClass: "",
          phone: "",
          note: "",
        },
  });

  const submit = form.handleSubmit(({ warehouseId, userId, ...profile }) => {
    setServerError(null);
    const handlers = {
      onSuccess: () => onClose(),
      onError: (error: unknown) => {
        setServerError(driverErrorMessage(error));
        if (!(error instanceof ApiError)) return;
        for (const name of SERVER_FIELDS) {
          const message = driverFieldMessage(error, name);
          if (message) form.setError(name, { type: "server", message });
        }
      },
    };
    if (driver)
      update.mutate(
        { driverId: driver.driverId, version: driver.version, body: profile },
        handlers,
      );
    else create.mutate({ warehouseId, userId, ...profile }, handlers);
  });

  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()}>
      <FormDialogBody
        title={driver ? `${F.editTitle} — ${driverDisplayName(driver)}` : F.createTitle}
        submitLabel={driver ? F.submitEdit : F.submitCreate}
        canSubmit={form.formState.isValid}
        isPending={create.isPending || update.isPending}
        error={serverError}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        {driver ? (
          <p className="text-ink-secondary text-[0.8125rem]">
            {driver.username} ·{" "}
            <span className="text-ink-primary font-medium">{driverWarehouseLabel(driver)}</span>
          </p>
        ) : (
          <DriverAccountFields form={form} o={options} canSeeUsers={canSeeUsers} />
        )}
        <DriverProfileFields form={form} autoFocus={Boolean(driver)} />
      </FormDialogBody>
    </FormDialog>
  );
}
