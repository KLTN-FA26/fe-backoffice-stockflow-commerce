"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { ADDRESS_GEO_SOURCE, UI_LABELS } from "@/constants";

import { ApiError } from "@/lib/api/error";

import { warehouseMapErrorMessage } from "@/features/warehouse-map/errors";
import { warehouseAddressSchema } from "@/features/warehouse-map/input-schemas";
import { useSetWarehouseAddress } from "@/features/warehouse-map/mutations";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { toast } from "@/components/shared/Toast";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";

import { WarehouseAddressField } from "../shared/WarehouseAddressField";

import type { Warehouse, WarehouseAddressBody } from "@/features/warehouse-map/types";

const L = UI_LABELS.warehouseMap;
const FIELD_ID = "wh-set-address";

/**
 * "Đặt địa chỉ" của kho chưa có toạ độ (gộp địa chỉ kho 05/12): chọn địa chỉ trên Goong một lần
 * (`POST /warehouses/{id}/address`). Chữ cũ của danh mục chỉ để gợi ý — gửi đi là chữ của ô Goong. Đặt một lần → hỏi
 * lại trước khi gửi. 409 `WAREHOUSE_ADDRESS_LOCKED` (người khác vừa đặt) → báo ngắn, đóng; danh mục tải lại.
 */
export function WarehouseAddressDialog({
  warehouse,
  onClose,
}: {
  warehouse: Warehouse;
  onClose: () => void;
}) {
  const form = useForm<WarehouseAddressBody>({
    resolver: zodResolver(warehouseAddressSchema),
    mode: "onChange",
    defaultValues: {
      version: warehouse.version,
      address: warehouse.address,
      latitude: Number.NaN,
      longitude: Number.NaN,
      geoSource: ADDRESS_GEO_SOURCE,
    },
  });
  const [address, latitude, longitude] = useWatch({
    control: form.control,
    name: ["address", "latitude", "longitude"],
  });
  const mutation = useSetWarehouseAddress();
  const [error, setError] = useState<string | null>(null);
  /** Thân đã hợp lệ, chờ xác nhận (địa chỉ không sửa được sau đó). */
  const [confirming, setConfirming] = useState<WarehouseAddressBody | null>(null);
  const { requestClose, discardDialog } = useConfirmDiscard(
    form.formState.isDirty,
    mutation.isPending,
    onClose,
  );
  const submit = form.handleSubmit(
    (body) => {
      setError(null);
      setConfirming(body);
    },
    () => document.getElementById(FIELD_ID)?.focus(),
  );
  const save = (body: WarehouseAddressBody) =>
    mutation.mutate(
      { warehouseId: warehouse.id, body },
      {
        onSuccess: () => {
          setConfirming(null);
          onClose();
        },
        onError: (e) => {
          setConfirming(null);
          if (e instanceof ApiError && e.code === "WAREHOUSE_ADDRESS_LOCKED") {
            toast.warning(warehouseMapErrorMessage(e));
            onClose();
            return;
          }
          setError(warehouseMapErrorMessage(e));
        },
      },
    );
  const errors = form.formState.errors;
  return (
    <>
      <FormDialog open onOpenChange={(open) => !open && requestClose()}>
        <FormDialogBody
          title={L.setAddressOf(warehouse.prefix)}
          description={warehouse.name}
          submitLabel={L.form.addressConfirm}
          canSubmit
          isPending={mutation.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          <WarehouseAddressField
            id={FIELD_ID}
            value={address}
            latitude={latitude}
            longitude={longitude}
            error={errors.latitude?.message ?? errors.longitude?.message ?? errors.address?.message}
            onText={(text) =>
              form.setValue("address", text, {
                shouldDirty: true,
                shouldValidate: form.formState.isSubmitted,
              })
            }
            onPoint={(point) => {
              // Đang gõ (chưa có điểm) thì chưa báo lỗi; báo khi bấm Lưu, sau đó theo từng thay đổi.
              const shouldValidate = point !== null || form.formState.isSubmitted;
              form.setValue("latitude", point?.latitude ?? Number.NaN, {
                shouldDirty: true,
                shouldValidate,
              });
              form.setValue("longitude", point?.longitude ?? Number.NaN, {
                shouldDirty: true,
                shouldValidate,
              });
              form.setValue("geoSource", point?.geoSource ?? ADDRESS_GEO_SOURCE);
            }}
          />
        </FormDialogBody>
      </FormDialog>
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && !mutation.isPending && setConfirming(null)}
        title={L.form.addressConfirmTitle}
        description={L.form.addressConfirmDescription}
        confirmLabel={L.form.addressConfirm}
        variant="default"
        loading={mutation.isPending}
        closeOnConfirm={false}
        onConfirm={() => confirming && save(confirming)}
      >
        {confirming && (
          <dl className="text-ink-primary space-y-2 text-sm">
            <div>
              <dt className="text-ink-secondary">{L.field.address}</dt>
              <dd className="break-words">{confirming.address}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">{L.form.coordinates}</dt>
              <dd className="font-mono tabular-nums">
                {confirming.latitude}, {confirming.longitude}
              </dd>
            </div>
          </dl>
        )}
      </ConfirmDialog>
      {discardDialog}
    </>
  );
}
