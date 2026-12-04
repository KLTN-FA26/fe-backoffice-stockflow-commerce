"use client";

import { Controller } from "react-hook-form";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { FREIGHT_BOOKING_LABELS as FB } from "@/constants/labels-freight";

import { MoneyInput } from "@/components/shared/MoneyInput";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { FieldError, MONO, fieldClass } from "../primitives";

import type { UseFormReturn } from "react-hook-form";
import type { BookingFormInput, BookingValues } from "@/features/shipping/types";

const D = UI_LABELS.shipping.ftl.bookDialog;
const LABEL = "text-ink-secondary mb-1 block text-xs font-medium";

type TextField = "vehiclePlate" | "driverName" | "driverPhone";

/**
 * Ô khai báo đặt xe (đặt ngoài hệ thống, không chọn bên vận chuyển — NC-1): giá đã thoả thuận chưa VAT (VC-11, §8 O-8), biển số, tài
 * xế, SĐT tài xế — cùng bắt buộc — và ghi chú tuỳ chọn (docs 09 §4.2 bước 6). Không có ô mã vận đơn: hệ thống cấp.
 */
export function BookingManualFields({
  form,
}: {
  form: UseFormReturn<BookingFormInput, unknown, BookingValues>;
}) {
  const errors = form.formState.errors;
  const text = (name: TextField, label: string, max: number, mono = false) => (
    <div>
      <Label htmlFor={`book-${name}`} className={LABEL}>
        {label} <span className="text-danger">*</span>
      </Label>
      <Input
        id={`book-${name}`}
        maxLength={max}
        autoComplete="off"
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `book-${name}-error` : undefined}
        className={`${fieldClass(!!errors[name])} ${mono ? MONO : ""}`}
        {...form.register(name)}
      />
      <FieldError id={`book-${name}-error`}>{errors[name]?.message}</FieldError>
    </div>
  );
  const priceError = errors.agreedPrice?.message;
  return (
    <>
      <div>
        <Label htmlFor="book-agreedPrice" className={LABEL}>
          {FB.agreedPrice} <span className="text-danger">*</span>
        </Label>
        <Controller
          control={form.control}
          name="agreedPrice"
          render={({ field }) => (
            <MoneyInput
              id="book-agreedPrice"
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              echo
              aria-invalid={priceError ? true : undefined}
              aria-describedby={priceError ? "book-agreedPrice-error" : "book-agreedPrice-hint"}
            />
          )}
        />
        <p id="book-agreedPrice-hint" className="text-ink-tertiary mt-1 text-xs">
          {FB.agreedPriceHint}
        </p>
        <FieldError id="book-agreedPrice-error">{priceError}</FieldError>
      </div>
      {text("vehiclePlate", D.vehiclePlate, SHIPPING_LIMITS.vehiclePlateMax, true)}
      {text("driverName", D.driverName, SHIPPING_LIMITS.driverNameMax)}
      {text("driverPhone", D.driverPhone, SHIPPING_LIMITS.driverPhoneMax, true)}
      <div>
        <Label htmlFor="book-note" className={LABEL}>
          {D.note}
        </Label>
        <Textarea
          id="book-note"
          rows={2}
          maxLength={SHIPPING_LIMITS.noteMax}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={errors.note ? "book-note-error" : undefined}
          {...form.register("note")}
        />
        <FieldError id="book-note-error">{errors.note?.message}</FieldError>
      </div>
      <p className="text-ink-tertiary text-xs">{D.waybillAuto}</p>
    </>
  );
}
