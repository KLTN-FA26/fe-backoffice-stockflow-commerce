"use client";

import { Controller } from "react-hook-form";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Label } from "@/components/ui/label";

import { CarrierSelect } from "../CarrierSelect";
import { FieldError } from "../primitives";
import { BookingApiFields } from "./BookingApiFields";
import { BookingManualFields } from "./BookingManualFields";
import { FreightBudgetPanel } from "./FreightBudgetPanel";
import { FreightOverrunRequestDialog } from "./FreightOverrunRequestDialog";
import { useBookingForm } from "./useBookingForm";

import type { Load } from "@/features/shipping/types";

const D = UI_LABELS.shipping.ftl.bookDialog;
const A = UI_LABELS.shipping.waybill.apiBooking;

/**
 * Ghi nhận đặt xe (BE `POST loads/{id}/booking`, docs 09 §4.2 bước 6): hãng bắt buộc. Hãng thường — đặt ngoài hệ thống —
 * nhập giá đã thoả thuận chưa VAT (VC-11, bắt buộc) và biển số / tài xế / mã vận đơn nếu đã có (bổ sung sau được, nhưng phải
 * có mã vận đơn trước khi ký). Hãng đặt xe qua API (BR-29) — hệ thống tạo đơn ở hãng — chỉ nhập giờ hẹn lấy hàng + thứ tự
 * điểm giao; giá là ước tính của loại xe đã xếp. Khối "Ngân sách chuyến" so giá với ngân sách (VC-12) và mở hộp gửi duyệt
 * khi vượt ngưỡng. Đặt lại khi còn VEHICLE_BOOKED thay thông tin cũ. Lỗi 409 / 422 / 502 của BE hiện inline.
 */
export function BookingDialog({ load, onClose }: { load: Load; onClose: () => void }) {
  const state = useBookingForm(load, onClose);
  const { form, book, api } = state;
  const errors = form.formState.errors;
  const booked = load.status === LOAD_STATUS.VEHICLE_BOOKED;

  return (
    <>
      <FormDialog open onOpenChange={(next) => !next && !book.isPending && onClose()}>
        <FormDialogBody
          title={`${booked ? D.rebookTitle : D.title} · ${load.code}`}
          description={api ? A.description : D.description}
          submitLabel={api ? A.submit : D.submit}
          canSubmit={form.formState.isValid}
          isPending={book.isPending}
          error={state.serverError}
          onSubmit={() => void state.submit()}
          onCancel={() => !book.isPending && onClose()}
        >
          <div>
            <Label
              htmlFor="book-carrier"
              className="text-ink-secondary mb-1 block text-xs font-medium"
            >
              {D.carrier} <span className="text-danger">*</span>
            </Label>
            <Controller
              control={form.control}
              name="carrierId"
              render={({ field }) => (
                <CarrierSelect
                  id="book-carrier"
                  value={field.value || null}
                  onChange={(next) => field.onChange(next ?? "")}
                  currentName={load.carrierName}
                  firstId={state.recentCarrierId}
                  // Docs 09 BR-16: đổi hãng chỉ bằng huỷ đặt xe rồi đặt lại — UI-only, BE re-check (409)
                  disabled={booked}
                />
              )}
            />
            {booked && (
              <p className="text-ink-tertiary mt-1 text-xs">
                {UI_LABELS.shipping.afterHandover.carrierLocked}
              </p>
            )}
            <FieldError>{errors.carrierId?.message}</FieldError>
          </div>
          {api ? (
            <BookingApiFields load={load} state={state} />
          ) : (
            <BookingManualFields form={form} />
          )}
          {state.carrierId && (
            <FreightBudgetPanel
              query={state.budget}
              price={state.price}
              carrierId={state.carrierId}
              carrierName={state.carrierName}
              onRequest={() => state.setRequestOpen(true)}
            />
          )}
        </FormDialogBody>
      </FormDialog>
      {state.requestOpen && (
        <FreightOverrunRequestDialog
          load={load}
          carrierId={state.carrierId}
          apiBooking={api}
          agreedPrice={state.agreedPrice}
          pickupAt={state.pickupAt}
          stops={state.stops}
          price={state.price}
          onClose={() => state.setRequestOpen(false)}
        />
      )}
    </>
  );
}
