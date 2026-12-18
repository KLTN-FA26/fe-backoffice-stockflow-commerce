"use client";

import { PRINT_METHOD_LABELS as L } from "@/constants";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { TextField } from "@/components/shared/TextField";

import { EnumField, FlagField } from "./form-controls";
import { INK_ENUMS, INK_FLAGS } from "./ink-field-config";

import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";
import type { PrintMethodForm } from "@/features/print-method/types";

const NUM = `${FORM_INPUT_CLASS} tabular-nums`;
const GRID = "grid gap-3 sm:grid-cols-2 lg:grid-cols-4";

/** Khối ô của form cách in — trang sửa xếp cả bốn khối, wizard tạo đặt mỗi khối một bước. */
export type PrintMethodSection = "general" | "ink" | "detail" | "order";

export type PrintMethodFieldsProps = {
  control: Control<PrintMethodForm>;
  register: UseFormRegister<PrintMethodForm>;
  errors: FieldErrors<PrintMethodForm>;
  creating: boolean;
  disabled: boolean;
};

/**
 * Một khối ô đặc tả cách in (FE-02 §B1 `PrintMethodRequest`): thông tin chung · mực và màu · nét và chữ nhỏ nhất ·
 * đặt hàng và thời gian. `code` chỉ sửa được khi tạo. Ô bắt buộc (mã khi tạo, tên, tối đa màu) có dấu *.
 */
export function PrintMethodSectionFields({
  section,
  control,
  register,
  errors,
  creating,
  disabled,
}: PrintMethodFieldsProps & { section: PrintMethodSection }) {
  const field = (
    name: keyof PrintMethodForm,
    label: string,
    extra: { hint?: string; numeric?: boolean; required?: boolean } = {},
  ) => (
    <TextField
      label={label}
      required={extra.required}
      className={extra.numeric ? NUM : FORM_INPUT_CLASS}
      inputMode={extra.numeric ? "decimal" : undefined}
      hint={extra.hint}
      error={errors[name]?.message}
      disabled={disabled}
      {...register(name)}
    />
  );
  const enumProps = { control, disabled };

  if (section === "general")
    return (
      <DetailPanel title={L.sectionGeneral}>
        <div className={GRID}>
          {creating ? field("code", L.code, { hint: L.codeHint, required: true }) : null}
          {field("name", L.name, { required: true })}
          {field("sortOrder", L.sortOrder, { numeric: true })}
          <div className="sm:col-span-2 lg:col-span-4">
            {field("customerNote", L.customerNote, { hint: L.customerNoteHint })}
          </div>
        </div>
      </DetailPanel>
    );
  if (section === "ink")
    return (
      <DetailPanel title={L.sectionInk}>
        <div className={GRID}>
          <EnumField {...enumProps} {...INK_ENUMS[0]} />
          {field("maxColours", L.maxColours, { numeric: true, required: true })}
          {INK_ENUMS.slice(1).map((item) => (
            <EnumField key={item.name} {...enumProps} {...item} />
          ))}
          <div className="flex flex-col justify-center gap-2 sm:col-span-2 lg:col-span-3">
            {INK_FLAGS.map(({ name, label }) => (
              <FlagField
                key={name}
                control={control}
                name={name}
                label={label}
                disabled={disabled}
              />
            ))}
          </div>
        </div>
      </DetailPanel>
    );
  if (section === "detail")
    return (
      <DetailPanel title={L.sectionDetail}>
        <div className={GRID}>
          {field("minLineMm", L.minLineMm, { numeric: true })}
          {field("minTextPt", L.minTextPt, { numeric: true })}
          {field("minReverseLineMm", L.minReverseLineMm, { numeric: true })}
          {field("minReverseTextPt", L.minReverseTextPt, { numeric: true })}
        </div>
      </DetailPanel>
    );
  return (
    <DetailPanel title={L.sectionOrder}>
      <div className="grid gap-3 sm:grid-cols-2">
        {field("minOrderQuantity", L.minOrderQuantity, {
          numeric: true,
          hint: L.minOrderQuantityHint,
        })}
        {field("leadTimeDays", L.leadTimeDays, { numeric: true, hint: L.leadTimeDaysHint })}
      </div>
    </DetailPanel>
  );
}

const SECTIONS: readonly PrintMethodSection[] = ["general", "ink", "detail", "order"];

/** Cả bốn khối xếp dọc — trang xem / sửa một cách in đã có. */
export function PrintMethodFields(props: PrintMethodFieldsProps) {
  return (
    <div className="space-y-5">
      {SECTIONS.map((section) => (
        <PrintMethodSectionFields key={section} section={section} {...props} />
      ))}
    </div>
  );
}
