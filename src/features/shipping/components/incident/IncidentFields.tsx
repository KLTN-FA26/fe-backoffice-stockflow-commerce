"use client";

import {
  DELIVERY_RECORD_LIMITS as LIM,
  INCIDENT_TYPE_LABELS,
  INCIDENT_TYPES,
  TRANSPORT_INCIDENT_LABELS as L,
} from "@/constants";
import {
  FIELD_LABEL_CLASS,
  fieldA11y,
  FORM_INPUT_CLASS,
  FormField,
} from "@/components/shared/FormField";
import { CodeText } from "@/components/shared/CodeText";
import { SegmentedControl } from "@/components/shared/SegmentedControl";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";

import { FieldError, MONO } from "../primitives";

import type { UseFormRegisterReturn } from "react-hook-form";
import type { IncidentType } from "@/constants";

export interface IncidentCartonOption {
  packageId: string;
  labelCode: string;
  /** Mã lô (sự cố rời trên chuyến) hoặc kết quả thùng (trong lệnh nhập thay). */
  hint?: string;
}

/**
 * Ô của một sự cố vận chuyển (BR-53): loại (mất / hư / khác), nguyên nhân, các thùng (≥ 1). Dùng trong hộp thoại nhập thay kết
 * quả giao và hộp thoại "Ghi sự cố" của chuyến.
 */
export function IncidentFields({
  id,
  type,
  onType,
  typeError,
  cause,
  causeError,
  options,
  selected,
  onToggle,
  cartonsError,
}: {
  id: string;
  type: IncidentType | undefined;
  onType: (type: IncidentType) => void;
  typeError?: string;
  cause: UseFormRegisterReturn;
  causeError?: string;
  options: readonly IncidentCartonOption[];
  selected: readonly string[];
  onToggle: (packageId: string, checked: boolean) => void;
  cartonsError?: string;
}) {
  return (
    <div className="space-y-3">
      <div>
        <p className={`${FIELD_LABEL_CLASS} mb-1`}>
          {L.type} <span className="text-danger">*</span>
        </p>
        <SegmentedControl
          id={`${id}-type`}
          label={L.type}
          value={type}
          onChange={onType}
          options={INCIDENT_TYPES.map((value) => ({
            value,
            label: INCIDENT_TYPE_LABELS[value] ?? value,
          }))}
        />
        <FieldError>{typeError}</FieldError>
      </div>
      <FormField id={`${id}-cause`} label={L.cause} required error={causeError}>
        <Textarea
          {...fieldA11y(`${id}-cause`, causeError)}
          {...cause}
          rows={2}
          maxLength={LIM.incidentCauseMax}
          placeholder={L.causePlaceholder}
          className={FORM_INPUT_CLASS.replace("h-9", "min-h-16")}
        />
      </FormField>
      <fieldset className="min-w-0">
        <legend className={`${FIELD_LABEL_CLASS} mb-1`}>
          {L.cartons} <span className="text-danger">*</span>
        </legend>
        <ul className="grid max-h-48 grid-cols-1 gap-1 overflow-y-auto">
          {options.map((option) => (
            <li key={option.packageId}>
              <label className="text-ink-primary flex items-center gap-2 text-[0.8125rem]">
                <Checkbox
                  checked={selected.includes(option.packageId)}
                  onCheckedChange={(checked) => onToggle(option.packageId, checked === true)}
                  aria-label={`${L.cartons} ${option.labelCode}`}
                />
                <span className={MONO}>{option.labelCode}</span>
                {option.hint && (
                  <span className="text-ink-tertiary truncate text-xs">
                    <CodeText>{option.hint}</CodeText>
                  </span>
                )}
              </label>
            </li>
          ))}
        </ul>
        <FieldError>{cartonsError}</FieldError>
      </fieldset>
    </div>
  );
}
