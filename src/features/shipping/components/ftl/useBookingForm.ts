import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { ApiError } from "@/lib/api/error";

import { bookingRequestBody } from "@/features/shipping/booking";
import { bookingInputSchema } from "@/features/shipping/booking-input-schema";
import { shippingErrorMessage } from "@/features/shipping/errors";
import { useBookLoad } from "@/features/shipping/ftl-mutations";
import { useActiveCarriers } from "@/features/shipping/queries";

import { useCarrierDefaults } from "./useCarrierDefaults";

import type { BookingFormInput, BookingValues, Load } from "@/features/shipping/types";

/** Ô BE có thể nêu trong `fieldErrors` của lần đặt (VC-11 thêm `agreedPrice`). */
const SERVER_FIELDS = [
  "carrierId",
  "vehiclePlate",
  "driverName",
  "driverPhone",
  "waybillNo",
  "agreedPrice",
] as const;

/**
 * State của hộp đặt xe (BE `POST loads/{id}/booking`, docs 09 §4.2 bước 6): đặt xe là khai báo tay — hãng, giá đã thoả
 * thuận chưa VAT (bắt buộc), biển số, tài xế, mã vận đơn nếu đã có. BE #569 bỏ nhánh API đặt xe, bảng giá tham khảo của hãng
 * và ngân sách chuyến / duyệt vượt.
 */
export function useBookingForm(load: Load, onClose: () => void) {
  // Callback mức hook: ghi cache đưa chuyến sang VEHICLE_BOOKED có thể gỡ hộp thoại trước callback của `mutate`
  const book = useBookLoad({ onSuccess: onClose });
  const { data: carriers } = useActiveCarriers({});
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<BookingFormInput, unknown, BookingValues>({
    resolver: zodResolver(bookingInputSchema),
    mode: "onChange",
    defaultValues: {
      carrierId: load.carrierId ?? "",
      vehiclePlate: load.vehiclePlate ?? "",
      driverName: load.driverName ?? "",
      driverPhone: load.driverPhone ?? "",
      // Đặt lại khi còn VEHICLE_BOOKED: mã vận đơn đang có giữ nguyên (BE: bỏ trống = giữ khi cùng hãng)
      waybillNo: load.waybillNo ?? "",
      // Đặt lại: giá đã nhập lần trước điền sẵn
      agreedPrice: load.bookedPrice != null ? String(Math.round(load.bookedPrice)) : "",
    },
  });
  // Sửa bất kỳ ô nào → lỗi máy chủ của lần gửi trước không còn đúng
  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ type }) => {
          if (type === "change") setServerError(null);
        },
      }),
    [form],
  );
  const carrierId = useWatch({ control: form.control, name: "carrierId" });
  const recentCarrierId = useCarrierDefaults(form, load.warehouseId, carriers?.items);

  const submit = form.handleSubmit((values) => {
    setServerError(null);
    book.mutate(
      { loadId: load.loadId, values: bookingRequestBody(values) },
      {
        onError: (error) => {
          setServerError(shippingErrorMessage(error));
          if (!(error instanceof ApiError)) return;
          for (const name of SERVER_FIELDS) {
            const message = error.fieldErrors?.[name];
            if (message) form.setError(name, { type: "server", message });
          }
        },
      },
    );
  });

  return { form, book, carrierId, recentCarrierId, serverError, submit };
}

export type BookingFormState = ReturnType<typeof useBookingForm>;
