"use client";

import { useWatch } from "react-hook-form";

import { QUOTE_FORM_LABELS } from "@/constants/labels-quote-form";
import { CUSTOMER_ADDRESS_LIMITS } from "@/constants/numbers";
import { VnDivisionFields } from "@/components/backoffice/VnDivisionFields";
import { FORM_INPUT_CLASS, FormField, fieldA11y } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";

import type { UseFormReturn } from "react-hook-form";
import type { VnDivisionFieldsText } from "@/components/backoffice/VnDivisionFields";
import type { VnDivisionChoice } from "@/components/backoffice/VnProvinceCombobox";
import type { QuoteAddressFormOutput, QuoteAddressFormValues } from "@/features/quote/types";

const L = QUOTE_FORM_LABELS.addressDialog;
type Form = UseFormReturn<QuoteAddressFormValues, unknown, QuoteAddressFormOutput>;
type TextField = "recipientName" | "phone" | "line1" | "line2";
const SET = { shouldDirty: true, shouldValidate: true } as const;

const DIVISION_TEXT: VnDivisionFieldsText = {
  province: { label: L.province, placeholder: L.provincePlaceholder, search: L.provinceSearch },
  ward: {
    label: L.ward,
    placeholder: L.wardPlaceholder,
    needsProvince: L.wardNeedsProvince,
    search: L.wardSearch,
  },
  loading: L.loading,
  empty: L.empty,
  failed: L.failed,
  retry: L.retry,
};

/**
 * The fields of a new delivery address (VC-7): recipient, phone, street, building / note, province and ward on the shared
 * `VnDivisionFields`. All typed by hand (decision 02/12/2026: no address suggestion). A province changed by hand empties
 * the ward (it belongs to another province).
 */
export function QuoteAddressFields({ form }: { form: Form }) {
  const { control, formState, register, setValue } = form;
  const { errors } = formState;
  const [provinceCode, provinceName, wardCode, wardName] = useWatch({
    control,
    name: ["provinceCode", "provinceName", "wardCode", "wardName"],
  });
  const setProvince = ({ code, name }: VnDivisionChoice) => {
    setValue("provinceCode", code, SET);
    setValue("provinceName", name, SET);
    setValue("wardCode", "", { shouldDirty: true });
    setValue("wardName", "", { shouldDirty: true });
  };
  const setWard = ({ code, name }: VnDivisionChoice) => {
    setValue("wardCode", code, SET);
    setValue("wardName", name, SET);
  };
  const text = (id: string, label: string, field: TextField) => (
    <FormField id={id} label={label} required={field !== "line2"} error={errors[field]?.message}>
      <Input
        {...register(field)}
        {...fieldA11y(id, errors[field]?.message)}
        className={FORM_INPUT_CLASS}
        {...(field === "line1" ? { maxLength: CUSTOMER_ADDRESS_LIMITS.lineMax } : {})}
      />
    </FormField>
  );
  const provinceError = errors.provinceName?.message ?? errors.provinceCode?.message;
  const wardError = errors.wardName?.message ?? errors.wardCode?.message;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {text("address-recipient", L.recipient, "recipientName")}
      {text("address-phone", L.phone, "phone")}
      <div className="sm:col-span-2">{text("address-line1", L.line1, "line1")}</div>
      <div className="sm:col-span-2">
        {text("address-line2", `${L.line2} ${QUOTE_FORM_LABELS.optional}`, "line2")}
      </div>
      <VnDivisionFields
        ids={{ province: "address-province", ward: "address-ward" }}
        text={DIVISION_TEXT}
        province={{ code: provinceCode ?? "", name: provinceName ?? "" }}
        ward={{ code: wardCode ?? "", name: wardName ?? "" }}
        errors={{ province: provinceError, ward: wardError }}
        onProvinceChange={setProvince}
        onWardChange={setWard}
        clearable
        className="sm:col-span-2"
      />
    </div>
  );
}
