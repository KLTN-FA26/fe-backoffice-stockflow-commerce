"use client";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { BookingManualFields } from "./BookingManualFields";
import { LoadVehicleSpec } from "./LoadVehicleSpec";
import { useBookingForm } from "./useBookingForm";

import type { Load } from "@/features/shipping/types";

const D = UI_LABELS.shipping.ftl.bookDialog;

/**
 * Ghi nhận đặt xe (BE `POST loads/{id}/booking`, docs 09 §4.2 bước 6; NC-1): kho đặt xe ngoài hệ thống rồi khai báo — KHÔNG
 * chọn bên vận chuyển. Biển số, tài xế, SĐT tài xế và giá đã thoả thuận chưa VAT (VC-11) bắt buộc, ghi chú tuỳ chọn. Loại xe, kích
 * thước thùng và tải trọng của xe trong kế hoạch hiện chỉ đọc (NC-1b). Mã vận đơn do hệ thống cấp lúc lưu. Đặt lại khi còn
 * VEHICLE_BOOKED thay thông tin cũ. Lỗi 409 / 422 của BE hiện inline.
 */
export function BookingDialog({ load, onClose }: { load: Load; onClose: () => void }) {
  const state = useBookingForm(load, onClose);
  const { form, book } = state;
  const booked = load.status === LOAD_STATUS.VEHICLE_BOOKED;

  return (
    <FormDialog open onOpenChange={(next) => !next && !book.isPending && onClose()}>
      <FormDialogBody
        title={`${booked ? D.rebookTitle : D.title} · ${load.code}`}
        description={D.description}
        submitLabel={D.submit}
        canSubmit={form.formState.isValid}
        isPending={book.isPending}
        error={state.serverError}
        onSubmit={() => void state.submit()}
        onCancel={() => !book.isPending && onClose()}
      >
        {load.vehicle && (
          <div className="border-border-default bg-bg-subtle rounded-[var(--r-sm)] border p-3">
            <p className="text-ink-secondary mb-2 text-xs font-medium">{D.vehicleFromPlan}</p>
            <LoadVehicleSpec load={load} />
            <p className="text-ink-tertiary mt-2 text-xs">{D.vehicleFromPlanHint}</p>
          </div>
        )}
        <BookingManualFields form={form} />
      </FormDialogBody>
    </FormDialog>
  );
}
