"use client";

import { Controller } from "react-hook-form";

import { LOCATION_LABEL_SCOPES, LOCATION_STATUS, UI_LABELS } from "@/constants";

import { LabelFormatPicker } from "@/components/backoffice/LabelFormatPicker";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import { FieldError, FormField } from "../shared/form-parts";
import { CodeListField } from "./CodeListField";
import { LABEL_LEGEND_CLASS as LEGEND, ShelfLabelFields } from "./ShelfLabelFields";

import type { UseFormReturn } from "react-hook-form";
import type {
  LocationLabelBody,
  LocationLabelInput,
  WarehouseLayout,
} from "@/features/warehouse-map/types";

const P = UI_LABELS.warehouseMap.print;

/**
 * Cột tuỳ chọn của dialog in nhãn: phạm vi (đúng một — docs 06 §4.3 bước 1, hiện sẵn cả bốn), ô của phạm vi đó, khổ
 * nhãn. Số nhãn sẽ in nằm ở chân dialog. Kệ ngừng dùng không có trong danh sách chọn (bin của nó bị bỏ).
 */
export function LabelScopeFields({
  form,
  layout,
  disabled,
}: {
  form: UseFormReturn<LocationLabelInput, unknown, LocationLabelBody>;
  layout: WarehouseLayout;
  disabled: boolean;
}) {
  const value = form.watch();
  const errors = form.formState.errors;
  const shelves = layout.shelves
    .filter((shelf) => shelf.status !== LOCATION_STATUS.INACTIVE)
    .sort((a, b) => a.code.localeCompare(b.code));
  const zones = [...layout.zones].sort((a, b) => a.name.localeCompare(b.name, "vi"));

  return (
    <fieldset disabled={disabled} className="m-0 min-w-0 space-y-5 border-0 p-0">
      <div className="space-y-2">
        <p id="label-scope" className={LEGEND}>
          {P.scope}
        </p>
        <Controller
          control={form.control}
          name="scope"
          render={({ field }) => (
            <SegmentedControl
              labelledBy="label-scope"
              columns={2}
              value={field.value}
              onChange={field.onChange}
              disabled={disabled}
              options={LOCATION_LABEL_SCOPES.map((scope) => ({
                value: scope,
                label: P.scopes[scope],
              }))}
            />
          )}
        />
        <FieldError>{errors.scope?.message}</FieldError>
      </div>

      {value.scope === "SHELF" && (
        <ShelfLabelFields form={form} shelves={shelves} shelfId={value.shelfId} />
      )}

      {value.scope === "ZONE" && (
        <Controller
          control={form.control}
          name="zoneId"
          render={({ field }) => (
            <FormField
              id="label-zone"
              label={P.zone}
              required
              hint={P.zoneHint}
              error={errors.zoneId?.message}
            >
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="label-zone" className={FORM_SELECT_CLASS}>
                  <SelectValue placeholder={P.zonePlaceholder} />
                </SelectTrigger>
                <TitledSelectContent title={P.zone}>
                  {zones.map((zone) => (
                    <SelectItem key={zone.id} value={zone.id}>
                      {zone.name}
                    </SelectItem>
                  ))}
                </TitledSelectContent>
              </Select>
            </FormField>
          )}
        />
      )}

      {value.scope === "CODES" && (
        <FormField
          id="label-codes"
          label={P.codes}
          required
          hint={P.codesHint}
          error={errors.codesText?.message}
        >
          <Controller
            control={form.control}
            name="codesText"
            render={({ field }) => (
              <CodeListField
                id="label-codes"
                value={field.value}
                onChange={field.onChange}
                invalid={!!errors.codesText}
                describedBy={errors.codesText ? "label-codes-error" : undefined}
              />
            )}
          />
        </FormField>
      )}

      <Controller
        control={form.control}
        name="format"
        render={({ field }) => (
          <LabelFormatPicker
            legend={P.format}
            name="location-label-format"
            value={field.value}
            onChange={field.onChange}
            disabled={disabled}
          />
        )}
      />
    </fieldset>
  );
}
