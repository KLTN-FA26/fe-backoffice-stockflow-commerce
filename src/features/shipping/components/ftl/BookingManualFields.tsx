"use client";

import { Controller } from "react-hook-form";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";
import { FREIGHT_BOOKING_LABELS as FB } from "@/constants/labels-freight";

import { MoneyInput } from "@/components/shared/MoneyInput";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { FieldError, MONO, fieldClass } from "../primitives";

import type { UseFormReturn } from "react-hook-form";
import type { BookingFormInput, BookingValues } from "@/features/shipping/types";

const D = UI_LABELS.shipping.ftl.bookDialog;
const LABEL = "text-ink-secondary mb-1 block text-xs font-medium";

type TextField = "vehiclePlate" | "driverName" | "driverPhone" | "waybillNo";

/**
 * Ô của hãng đặt ngoài hệ thống (MANUAL / WEBHOOK_LOAD): giá đã thoả thuận chưa VAT — bắt buộc, lưu và so với ngân sách
 * chuyến (VC-11, §8 O-8) — rồi biển số / tài xế / SĐT / mã vận đơn nếu đã có (docs 09 §4.2 bước 6).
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
        {label}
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
      {text("waybillNo", D.waybillNo, SHIPPING_LIMITS.waybillNoMax, true)}
    </>
  );
}
