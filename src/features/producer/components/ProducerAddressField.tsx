"use client";

import { useWatch } from "react-hook-form";

import { PRODUCTION_LABELS } from "@/constants";

import { SettingsPointField } from "@/components/backoffice/SettingsPointField";

import type { UseFormReturn } from "react-hook-form";
import type { ProducerFormValues } from "@/features/producer/types";

const F = PRODUCTION_LABELS.producer.form;

/**
 * Địa chỉ đơn vị sản xuất: chọn từ gợi ý Goong (ô dùng chung với địa chỉ kho), lưu chữ của gợi ý cùng toạ độ của nó.
 * Gõ tay hay sửa chữ sau khi chọn thì mất toạ độ, nên chưa lưu được tới khi chọn lại một gợi ý; sửa mà không đụng ô thì
 * gửi lại địa chỉ và toạ độ đã lưu.
 */
export function ProducerAddressField({ form }: { form: UseFormReturn<ProducerFormValues> }) {
  const [address, latitude, longitude] = useWatch({
    control: form.control,
    name: ["address", "latitude", "longitude"],
  });
  return (
    <SettingsPointField
      id="producer-address"
      label={F.address}
      required
      error={form.formState.errors.address?.message}
      value={address}
      located={latitude !== null && longitude !== null}
      onChange={(text) => form.setValue("address", text, { shouldDirty: true })}
      onPoint={(point) => {
        form.setValue("latitude", point?.latitude ?? null, { shouldDirty: true });
        form.setValue("longitude", point?.longitude ?? null, { shouldDirty: true });
        // The point and the text are judged together on `address`, so re-run it once both are set.
        void form.trigger("address");
      }}
    />
  );
}
