import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { CARRIER_REFUSAL_CODE, UI_LABELS } from "@/constants";
import { FREIGHT_PRICE_SOURCE } from "@/constants/freight";

import { ApiError } from "@/lib/api/error";

import { bookingRequestBody, isApiBooking, pickupInstant } from "@/features/shipping/booking";
import {
  carrierRefusalCode,
  isOverrunApprovalRequired,
  shippingErrorMessage,
} from "@/features/shipping/errors";
import { useCarrierEstimate } from "@/features/shipping/estimate-api";
import { useLoadFreightBudget } from "@/features/shipping/freight-queries";
import { typedPrice } from "@/features/shipping/freight-selectors";
import { useBookLoad } from "@/features/shipping/ftl-mutations";
import { bookingInputSchema } from "@/features/shipping/booking-input-schema";
import { useActiveCarriers } from "@/features/shipping/queries";

import { useCarrierDefaults } from "./useCarrierDefaults";

import type { BookingFormInput, BookingValues, Load } from "@/features/shipping/types";

const A = UI_LABELS.shipping.waybill.apiBooking;

/** Ô BE có thể nêu trong `fieldErrors` của lần đặt (VC-11 thêm `agreedPrice`). */
const SERVER_FIELDS = [
  "carrierId",
  "vehiclePlate",
  "driverName",
  "driverPhone",
  "waybillNo",
  "pickupAt",
  "agreedPrice",
] as const;

/**
 * State của hộp đặt xe (BE `POST loads/{id}/booking`, docs 09 §4.2 bước 6): hãng, kiểu kết nối (API hay không), thứ tự
 * điểm giao, bảng giá tham khảo của hãng API, ngân sách chuyến (VC-11) và giá đang đặt để so — hãng API: giá chưa VAT của
 * loại xe đã xếp; hãng khác: giá Điều phối gõ. BE trả 409 FREIGHT_OVERRUN_APPROVAL_REQUIRED (VC-12) → mở luôn hộp gửi duyệt;
 * nút đặt xe không bị khoá vì ngân sách — BE là bên quyết định.
 */
export function useBookingForm(load: Load, onClose: () => void) {
  // Callback mức hook: ghi cache đưa chuyến sang VEHICLE_BOOKED có thể gỡ hộp thoại trước callback của `mutate`
  const book = useBookLoad({ onSuccess: onClose });
  const { data: carriers } = useActiveCarriers({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [stops, setStops] = useState<string[]>(() => load.shipments.map((s) => s.shipmentId));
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
      pickupAt: "",
      // Đặt lại: giá Điều phối đã nhập lần trước điền sẵn (đặt lại thay giá và ngân sách — §1.10)
      agreedPrice:
        load.bookedPriceSource === FREIGHT_PRICE_SOURCE.DISPATCHER && load.bookedPrice != null
          ? String(Math.round(load.bookedPrice))
          : "",
      apiBooking: false,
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
  // Kiểu kết nối của hãng đang chọn; hãng không còn trong danh sách đang dùng thì lấy theo chuyến đã đặt
  const chosen = carriers?.items.find((carrier) => carrier.carrierId === carrierId);
  const api = isApiBooking(
    chosen
      ? chosen.connection?.connectionType
      : carrierId === load.carrierId
        ? load.carrierConnectionType
        : null,
  );
  // Cờ của form: giá đã thoả thuận bắt buộc chỉ khi hãng không đặt qua API (VC-11)
  useEffect(() => {
    form.setValue("apiBooking", api, { shouldValidate: true });
  }, [api, form]);
  // 09 BR-30: bảng giá tham khảo theo giờ hẹn + thứ tự điểm giao đang chọn — chỉ hãng đặt xe qua API, không chặn nút tạo
  const pickupAt = useWatch({ control: form.control, name: "pickupAt" });
  const estimate = useCarrierEstimate({
    enabled: api,
    loadId: load.loadId,
    carrierId,
    pickupAt: pickupInstant(pickupAt),
    stops,
  });
  const budget = useLoadFreightBudget(load.loadId);
  const agreedDigits = useWatch({ control: form.control, name: "agreedPrice" });
  const plannedRow = estimate.data?.rows.find((row) => row.planned);
  const price = api ? (plannedRow?.priceExclVat ?? null) : typedPrice(agreedDigits);

  const submit = form.handleSubmit((values) => {
    setServerError(null);
    book.mutate(
      { loadId: load.loadId, values: bookingRequestBody(values, api, stops) },
      {
        onError: (error) => {
          setServerError(shippingErrorMessage(error));
          // VC-12: vượt ngân sách từ ngưỡng trở lên → mở luôn hộp gửi duyệt, khối ngân sách tải lại
          if (isOverrunApprovalRequired(error)) {
            void budget.refetch();
            setRequestOpen(true);
          }
          if (!(error instanceof ApiError)) return;
          // Giờ hẹn ngoài giờ phục vụ của hãng: chỉ vào ô giờ (câu đầy đủ của BE đã ở trên)
          if (carrierRefusalCode(error) === CARRIER_REFUSAL_CODE.INVALID_SERVICE_HOUR)
            form.setError("pickupAt", { type: "server", message: A.pickupAtOutOfHours });
          for (const name of SERVER_FIELDS) {
            const message = error.fieldErrors?.[name];
            if (message) form.setError(name, { type: "server", message });
          }
        },
      },
    );
  });

  return {
    form,
    book,
    api,
    carrierId,
    carrierName: chosen?.name ?? load.carrierName ?? null,
    recentCarrierId,
    stops,
    setStops,
    estimate,
    budget,
    price,
    agreedPrice: typedPrice(agreedDigits) ?? undefined,
    pickupAt,
    serverError,
    requestOpen,
    setRequestOpen,
    submit,
  };
}

export type BookingFormState = ReturnType<typeof useBookingForm>;
