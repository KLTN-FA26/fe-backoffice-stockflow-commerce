"use client";

import { useState } from "react";

import { addDays, todayIso } from "@/lib/date-range";
import { ApiError } from "@/lib/api/error";
import { DatePicker } from "@/components/shared/DatePicker";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { FORM_INPUT_CLASS, FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { toast } from "@/components/shared/Toast";
import { Input } from "@/components/ui/input";

import { useSaveTaxRatePeriod } from "../mutations";
import { taxRatePeriodInputSchema } from "../schemas";

import { TAX_RATE_COPY as C, taxClassLabel } from "./copy";

import type { TaxRatePeriod } from "../types";

type Field = "taxClass" | "rate" | "validFrom" | "validTo" | "note";

/** "8", "8,5", "8.5" → số; ô trống → NaN (zod báo "Nhập thuế suất"). */
const parseRate = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : Number.NaN);

/** Lỗi BE → câu ngắn theo mã; lỗi từng trường (BE `fieldErrors`) hiện dưới ô của nó. */
function refusalText(error: unknown): string {
  if (error instanceof ApiError) return C.errors[error.code] ?? C.failed;
  return C.failed;
}

/**
 * Hộp thoại thêm / sửa MỘT kỳ thuế suất: nhóm thuế, thuế suất, từ ngày (sau hôm nay), đến ngày, ghi chú. Chỉ kỳ sắp tới
 * mới mở được để sửa — BE kiểm lại (`TAX_RATE_PERIOD_STARTED`, `TAX_RATE_PERIOD_OVERLAP`).
 */
export function TaxRatePeriodDialog({
  period,
  classes,
  onClose,
}: {
  /** null → thêm kỳ mới. */
  period: TaxRatePeriod | null;
  classes: readonly string[];
  onClose: () => void;
}) {
  const save = useSaveTaxRatePeriod();
  const tomorrow = addDays(todayIso(), 1);
  const [taxClass, setTaxClass] = useState(
    period?.taxClass ?? (classes.includes("STANDARD") ? "STANDARD" : (classes[0] ?? "")),
  );
  const [rate, setRate] = useState(period ? String(period.rate) : "");
  const [validFrom, setValidFrom] = useState(period?.validFrom ?? "");
  const [validTo, setValidTo] = useState(period?.validTo ?? "");
  const [note, setNote] = useState(period?.note ?? "");
  const [touched, setTouched] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Partial<Record<Field, string>>>({});
  // TAX_RATE_PERIOD_OVERLAP is about the days (of this class): the message stays at form level and the two date fields
  // are marked until one of them, or the class, changes - never the rate, which the refusal does not name.
  const [overlap, setOverlap] = useState(false);
  const daysChanged = () => {
    if (!overlap) return;
    setOverlap(false);
    setRefusal(null);
  };

  const parsed = taxRatePeriodInputSchema.safeParse({
    taxClass,
    rate: parseRate(rate),
    validFrom,
    validTo,
    note,
  });
  const clientErrors: Partial<Record<Field, string>> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as Field;
      clientErrors[key] ??= issue.message;
    }
  }
  const errorOf = (field: Field) =>
    (touched ? clientErrors[field] : undefined) ?? serverErrors[field];

  const submit = () => {
    setTouched(true);
    if (!parsed.success) return;
    setRefusal(null);
    setServerErrors({});
    save.mutate(
      { id: period?.id ?? null, input: parsed.data },
      {
        onSuccess: () => {
          toast.success(C.saved);
          onClose();
        },
        onError: (error) => {
          setOverlap(error instanceof ApiError && error.code === "TAX_RATE_PERIOD_OVERLAP");
          if (error instanceof ApiError && error.fieldErrors) {
            setServerErrors(error.fieldErrors as Partial<Record<Field, string>>);
          }
          setRefusal(refusalText(error));
        },
      },
    );
  };

  const id = (field: Field) => `tax-rate-${field}`;
  return (
    <FormDialog open onOpenChange={(next) => !next && !save.isPending && onClose()}>
      <FormDialogBody
        title={period ? C.editTitle : C.addTitle}
        submitLabel={C.save}
        canSubmit={!touched || parsed.success}
        isPending={save.isPending}
        error={refusal}
        reserveError
        onSubmit={submit}
        onCancel={onClose}
      >
        {/* Every field keeps room for one message line under it, so an error appearing does not move the dialog */}
        <div className="grid grid-cols-2 gap-3 [&>*]:min-h-[5.25rem]">
          <FormField
            id={id("taxClass")}
            label={C.col.taxClass}
            required
            error={errorOf("taxClass")}
          >
            <Select
              value={taxClass}
              onValueChange={(next) => {
                setTaxClass(next);
                daysChanged();
              }}
            >
              <SelectTrigger id={id("taxClass")} className={FORM_SELECT_CLASS}>
                <SelectValue placeholder={C.col.taxClass} />
              </SelectTrigger>
              <TitledSelectContent title={C.col.taxClass}>
                {classes.map((code) => (
                  <SelectItem key={code} value={code}>
                    {taxClassLabel(code)}
                  </SelectItem>
                ))}
              </TitledSelectContent>
            </Select>
          </FormField>
          <FormField id={id("rate")} label={`${C.col.rate} (%)`} required error={errorOf("rate")}>
            <Input
              {...fieldA11y(id("rate"), errorOf("rate"))}
              inputMode="decimal"
              value={rate}
              onChange={(event) => setRate(event.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </FormField>
          <FormField id={id("validFrom")} label={C.col.from} required error={errorOf("validFrom")}>
            <DatePicker
              {...fieldA11y(id("validFrom"), errorOf("validFrom"))}
              aria-invalid={errorOf("validFrom") || overlap ? true : undefined}
              value={validFrom}
              min={tomorrow}
              quickKind="future"
              onChange={(next) => {
                setValidFrom(next);
                daysChanged();
              }}
            />
          </FormField>
          <FormField id={id("validTo")} label={C.col.to} required error={errorOf("validTo")}>
            <DatePicker
              {...fieldA11y(id("validTo"), errorOf("validTo"))}
              aria-invalid={errorOf("validTo") || overlap ? true : undefined}
              value={validTo}
              min={validFrom || tomorrow}
              quickKind="future"
              onChange={(next) => {
                setValidTo(next);
                daysChanged();
              }}
            />
          </FormField>
          <FormField
            id={id("note")}
            label={C.col.note}
            error={errorOf("note")}
            className="col-span-2"
          >
            <Input
              {...fieldA11y(id("note"), errorOf("note"))}
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className={FORM_INPUT_CLASS}
            />
          </FormField>
        </div>
      </FormDialogBody>
    </FormDialog>
  );
}
