"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { ADDRESS_GEO_SOURCE } from "@/constants";
import { PRICING_ERRORS, PRICING_LABELS as L } from "@/constants/labels-pricing-settings";

import { ApiError } from "@/lib/api/error";
import { pricingFormError } from "@/lib/validation/pricing-form-error";

import { SettingsPointField } from "@/components/backoffice/SettingsPointField";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { toast } from "@/components/shared/Toast";
import { useConfirmDiscard } from "@/components/shared/useConfirmDiscard";

import { useSaveOrigin } from "../distance-mutations";
import { originInput } from "../distance-schemas";

import type { Origin, OriginInput } from "../distance-types";

interface OriginDialogProps {
  row: Origin;
  close: () => void;
}

const FIELD_ID = "origin-address";

/**
 * Đặt điểm xuất phát lần đầu (hợp đồng Goong 04/12). Lưu khi chưa có điểm → báo ngay ô địa chỉ và đưa con trỏ về đó.
 * Điểm chỉ đặt một lần → hỏi lại ("Lưu điểm kho?") trước khi gửi.
 * 409 `FREIGHT_ORIGIN_LOCKED` (người khác vừa đặt) → báo ngắn, đóng hộp; danh sách tải lại thành chỉ xem.
 */
export function OriginDialog({ row, close }: OriginDialogProps) {
  const form = useForm<OriginInput>({
    resolver: zodResolver(originInput),
    mode: "onChange",
    defaultValues: {
      version: row.version,
      address: row.address ?? "",
      latitude: row.latitude ?? NaN,
      longitude: row.longitude ?? NaN,
      geoSource: ADDRESS_GEO_SOURCE,
    },
  });
  const value = useWatch({ control: form.control });
  const latitude = value.latitude ?? NaN;
  const longitude = value.longitude ?? NaN;
  const located = Number.isFinite(latitude) && Number.isFinite(longitude);
  const mutation = useSaveOrigin();
  const [error, setError] = useState<string | null>(null);
  /** Thân đã hợp lệ, chờ người dùng xác nhận lưu (điểm không sửa được sau đó). */
  const [confirming, setConfirming] = useState<OriginInput | null>(null);
  const { requestClose, discardDialog } = useConfirmDiscard(
    form.formState.isDirty,
    mutation.isPending,
    close,
  );
  const submit = form.handleSubmit(
    (body) => {
      setError(null);
      setConfirming(body);
    },
    () => document.getElementById(FIELD_ID)?.focus(),
  );
  const save = (body: OriginInput) =>
    mutation.mutate(
      { warehouseId: row.warehouseId, body },
      {
        onSuccess: () => {
          setConfirming(null);
          close();
        },
        onError: (e) => {
          setConfirming(null);
          if (e instanceof ApiError && e.code === "FREIGHT_ORIGIN_LOCKED") {
            toast.warning(PRICING_ERRORS.FREIGHT_ORIGIN_LOCKED);
            close();
            return;
          }
          setError(
            pricingFormError<OriginInput>(
              form.setError,
              ["address", "latitude", "longitude", "geoSource"],
              e,
            ),
          );
        },
      },
    );
  return (
    <>
      <FormDialog open onOpenChange={(open) => !open && requestClose()}>
        <FormDialogBody
          title={L.setOriginOf(row.warehouseCode)}
          description={row.warehouseName}
          submitLabel={L.save}
          canSubmit
          isPending={mutation.isPending}
          error={error}
          onSubmit={() => void submit()}
          onCancel={requestClose}
        >
          <SettingsPointField
            id={FIELD_ID}
            label={L.address}
            required
            hint={L.originDescription}
            error={
              form.formState.errors.latitude?.message ??
              form.formState.errors.longitude?.message ??
              form.formState.errors.address?.message
            }
            value={value.address ?? ""}
            located={located}
            map={{ point: located ? { latitude, longitude } : null }}
            onChange={(address) =>
              form.setValue("address", address, {
                shouldDirty: true,
                shouldValidate: form.formState.isSubmitted,
              })
            }
            onPoint={(p) => {
              // Đang gõ (chưa có điểm) thì chưa báo lỗi; báo khi bấm Lưu, sau đó theo từng thay đổi.
              const shouldValidate = p !== null || form.formState.isSubmitted;
              form.setValue("latitude", p?.latitude ?? NaN, { shouldDirty: true, shouldValidate });
              form.setValue("longitude", p?.longitude ?? NaN, {
                shouldDirty: true,
                shouldValidate,
              });
              form.setValue("geoSource", p?.geoSource ?? ADDRESS_GEO_SOURCE);
            }}
          />
        </FormDialogBody>
      </FormDialog>
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && !mutation.isPending && setConfirming(null)}
        title={L.originConfirmTitle}
        description={L.originConfirmDescription}
        confirmLabel={L.originConfirm}
        variant="default"
        loading={mutation.isPending}
        closeOnConfirm={false}
        onConfirm={() => confirming && save(confirming)}
      >
        {confirming && (
          <dl className="text-ink-primary space-y-2 text-sm">
            <div>
              <dt className="text-ink-secondary">{L.warehouse}</dt>
              <dd>{row.warehouseName}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">{L.address}</dt>
              <dd className="break-words">{confirming.address}</dd>
            </div>
            <div>
              <dt className="text-ink-secondary">{L.coordinates}</dt>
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
