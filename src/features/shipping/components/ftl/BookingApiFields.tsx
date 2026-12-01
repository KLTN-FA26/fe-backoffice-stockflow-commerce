"use client";

import { Controller } from "react-hook-form";

import { SHIPPING_LIMITS, UI_LABELS } from "@/constants";

import { addDaysIso, toLocalDateTime, todayAt, todayIso } from "@/lib/format";

import { moveStop } from "@/features/shipping/booking";

import { DateTimePicker } from "@/components/shared/DateTimePicker";
import { Label } from "@/components/ui/label";

import { FieldError } from "../primitives";
import { BookingEstimate } from "./BookingEstimate";
import { BookingStops } from "./BookingStops";

import type { Load } from "@/features/shipping/types";
import type { QuickDateTime } from "@/components/shared/DateTimePicker";
import type { BookingFormState } from "./useBookingForm";

const A = UI_LABELS.shipping.waybill.apiBooking;

/** Nút chọn nhanh giờ hẹn lấy hàng: sớm nhất (bỏ trống), 08:30 hôm nay (nếu chưa qua), 08:30 ngày mai. */
function pickupQuickOptions() {
  const time = SHIPPING_LIMITS.quickPickupTime;
  const todayAtTime = todayAt(time);
  const options: QuickDateTime[] = [
    { label: A.pickupQuickEarliest, value: () => "" },
    ...(todayAtTime > toLocalDateTime()
      ? [{ label: A.pickupQuickToday(time), value: () => todayAtTime }]
      : []),
    {
      label: A.pickupQuickTomorrow(time),
      value: () => `${addDaysIso(todayIso(), 1)}T${time}`,
    },
  ];
  return options;
}

/**
 * Hãng đặt xe qua API (BR-29) — hệ thống tạo đơn ở hãng: giờ hẹn lấy hàng, thứ tự điểm giao và bảng giá tham khảo; giá
 * chưa VAT của loại xe đã xếp là giá đặt được lưu và so với ngân sách chuyến (VC-11, §8 O-7).
 */
export function BookingApiFields({ load, state }: { load: Load; state: BookingFormState }) {
  const { form, book, estimate, stops, setStops } = state;
  const errors = form.formState.errors;
  return (
    <>
      <div>
        <Label
          htmlFor="book-pickupAt"
          className="text-ink-secondary mb-1 block text-xs font-medium"
        >
          {A.pickupAt}
        </Label>
        <Controller
          control={form.control}
          name="pickupAt"
          render={({ field }) => (
            <DateTimePicker
              id="book-pickupAt"
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              showReason={false}
              quick={pickupQuickOptions()}
              className="h-8"
              aria-invalid={errors.pickupAt ? true : undefined}
              aria-describedby={errors.pickupAt ? "book-pickupAt-error" : "book-pickupAt-hint"}
            />
          )}
        />
        <p id="book-pickupAt-hint" className="text-ink-tertiary mt-1 text-xs">
          {A.pickupAtHint}
        </p>
        <FieldError id="book-pickupAt-error">{errors.pickupAt?.message}</FieldError>
      </div>
      <BookingStops
        load={load}
        order={stops}
        disabled={book.isPending}
        onMove={(index, delta) => setStops((order) => moveStop(order, index, delta))}
      />
      <BookingEstimate
        estimate={estimate.data}
        isLoading={estimate.isFetching}
        loadPlanId={load.loadPlanId}
      />
      {book.isPending && (
        <p role="status" className="text-ink-secondary text-xs">
          {A.waitNote}
        </p>
      )}
    </>
  );
}
