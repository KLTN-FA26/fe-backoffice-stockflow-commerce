"use client";

import { UI_LABELS } from "@/constants";

import { SettingsPointField } from "@/components/backoffice/SettingsPointField";

import { FormField } from "./form-parts";

import type { AddressPoint } from "@/lib/references/address-suggestions";

const L = UI_LABELS.warehouseMap;

/**
 * Ô địa chỉ kho (gộp địa chỉ kho 05/12): gợi ý Goong + bản đồ kéo ghim, một ô duy nhất — chữ gửi đi là chữ của ô này.
 * Đổi chữ thì mất điểm (SettingsPointField), nên địa chỉ lưu luôn đi cùng toạ độ của nó. Dùng ở khai báo kho và ở
 * "Đặt địa chỉ" của kho chưa có toạ độ.
 */
export function WarehouseAddressField({
  id,
  value,
  latitude,
  longitude,
  error,
  onText,
  onPoint,
}: {
  id: string;
  value: string;
  latitude: number;
  longitude: number;
  error?: string;
  onText: (text: string) => void;
  onPoint: (point: AddressPoint | null) => void;
}) {
  const located = Number.isFinite(latitude) && Number.isFinite(longitude);
  return (
    <SettingsPointField
      id={id}
      label={L.field.address}
      Field={FormField}
      required
      hint={L.form.addressHint}
      error={error}
      value={value}
      located={located}
      map={{ point: located ? { latitude, longitude } : null }}
      onChange={onText}
      onPoint={onPoint}
    />
  );
}
