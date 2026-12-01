"use client";

import { useWatch } from "react-hook-form";

import { UI_LABELS } from "@/constants";
import { joinVnAddress } from "@/lib/references/vn-divisions";
import { VnDivisionFields } from "@/components/backoffice/VnDivisionFields";

import { FormField, TextInput } from "../shared/form-parts";

import type { UseFormReturn } from "react-hook-form";
import type { VnDivisionFieldsText } from "@/components/backoffice/VnDivisionFields";
import type { WarehouseCreateBody, WarehouseCreateInput } from "@/features/warehouse-map/types";

const L = UI_LABELS.warehouseMap;
const F = L.form;

type Form = UseFormReturn<WarehouseCreateInput, unknown, WarehouseCreateBody>;
const VALIDATE = { shouldValidate: true, shouldDirty: true } as const;

const DIVISION_TEXT: VnDivisionFieldsText = {
  province: {
    label: L.field.province,
    placeholder: F.provincePlaceholder,
    search: F.divisionSearch,
  },
  ward: {
    label: L.field.ward,
    placeholder: F.wardPlaceholder,
    needsProvince: F.wardNeedsProvince,
    search: F.divisionSearch,
  },
  loading: F.divisionLoading,
  empty: F.divisionEmpty,
  failed: F.divisionFailed,
  retry: UI_LABELS.common.retry,
  manualNotice: F.divisionFailed,
};

/**
 * Địa chỉ kho theo đơn vị hành chính 2 cấp: chọn tỉnh / thành → phường / xã của tỉnh đó (`VnDivisionFields` dùng chung)
 * → số nhà, tên đường; xem trước chuỗi sẽ lưu (BE chỉ có một trường `address`). API tỉnh / xã lỗi → nhập tay tên.
 */
export function WarehouseAddressFields({ form }: { form: Form }) {
  const [provinceCode, provinceName, wardName, street] = useWatch({
    control: form.control,
    name: ["provinceCode", "provinceName", "wardName", "street"],
  });
  const errors = form.formState.errors;
  const preview = joinVnAddress(street, wardName, provinceName);

  return (
    <section className="space-y-3">
      <h3 className="text-ink-primary text-sm font-semibold">{F.sectionAddress}</h3>
      <VnDivisionFields
        ids={{ province: "wh-province", ward: "wh-ward" }}
        text={DIVISION_TEXT}
        field={FormField}
        province={{ code: provinceCode, name: provinceName }}
        ward={{ code: "", name: wardName }}
        errors={{ province: errors.provinceName?.message, ward: errors.wardName?.message }}
        onProvinceChange={(province) => {
          form.setValue("provinceCode", province.code);
          form.setValue("provinceName", province.name, VALIDATE);
          // Đổi tỉnh → phường / xã cũ không còn thuộc tỉnh mới
          form.setValue("wardName", "", { shouldDirty: true });
        }}
        onWardChange={(ward) => form.setValue("wardName", ward.name, VALIDATE)}
        manual={{
          province: () => (
            <TextInput
              id="wh-province"
              error={errors.provinceName?.message}
              {...form.register("provinceName")}
            />
          ),
          ward: () => (
            <TextInput
              id="wh-ward"
              error={errors.wardName?.message}
              {...form.register("wardName")}
            />
          ),
        }}
      />
      <FormField id="wh-street" label={L.field.street} required error={errors.street?.message}>
        <TextInput
          id="wh-street"
          error={errors.street?.message}
          autoComplete="off"
          placeholder={F.streetPlaceholder}
          {...form.register("street")}
        />
      </FormField>
      {preview && (
        <p className="text-ink-tertiary text-xs">
          {F.addressPreview}: <span className="text-ink-secondary">{preview}</span>
        </p>
      )}
    </section>
  );
}
