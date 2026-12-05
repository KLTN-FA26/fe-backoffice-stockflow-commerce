"use client";

import { Ban, Pencil, UserRound } from "lucide-react";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { hasLoadAction } from "@/features/shipping/lifecycle";
import { Alert } from "@/components/shared/Alert";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { SplitActions } from "@/components/shared/SplitActions";

import { BookingInfo } from "./BookingInfo";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";

const B = UI_LABELS.shipping.ftl.booking;

export type BookingDialogKind = "book" | "cancelBooking" | "driver";

/**
 * Đặt xe của một xe trong kế hoạch (docs 09 §4.2 bước 5): biển số, tài xế đã đặt ở ngoài hệ thống. Việc chính của từng
 * bước (ghi nhận đặt xe, in bộ chứng từ, xác nhận bàn giao) nằm ở dải "Việc tiếp theo" — thẻ này chỉ giữ nút sửa tài xế / sửa
 * thông tin đặt xe và huỷ đặt xe. Nút gate theo `allowedLoadActions` (quyền + trạng thái); sau khi bàn giao thẻ chỉ còn để
 * xem. Backend phải re-check (BR-14).
 */
export function BookingCard({
  load,
  actions,
  onOpen,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  onOpen: (dialog: BookingDialogKind) => void;
}) {
  const planned = load.status === LOAD_STATUS.PLANNED;
  // Chưa đặt xe: nút "Ghi nhận đặt xe" nằm ở dải "Việc tiếp theo" — thẻ không nhắc lại
  const rebook = planned ? undefined : hasLoadAction(actions, "book");
  const cancelBooking = hasLoadAction(actions, "cancelBooking");
  const driver = hasLoadAction(actions, "recordDriver");
  const items = [
    rebook && (
      <ActionTrigger
        key="book"
        icon={Pencil}
        label={B.rebook}
        disabled={!!rebook.disabledReason}
        onClick={() => onOpen("book")}
      />
    ),
    driver && (
      <ActionTrigger
        key="driver"
        icon={UserRound}
        label={load.driverName ? B.editDriver : B.enterDriver}
        onClick={() => onOpen("driver")}
      />
    ),
    cancelBooking && (
      <ActionTrigger
        key="cancel"
        icon={Ban}
        label={B.cancel}
        danger
        onClick={() => onOpen("cancelBooking")}
      />
    ),
  ];
  const [primary, ...secondary] = items.filter(Boolean);
  return (
    <section className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)]">
      <div className="mb-3">
        <h2 className="text-ink-primary text-[0.9375rem] font-semibold">{B.title}</h2>
      </div>
      {planned && <p className="text-ink-secondary mb-3 text-[0.8125rem]">{B.hintPlanned}</p>}
      {planned && load.bookingCancelReason && (
        <Alert tone="warning" className="mb-3">
          {B.lastCancelled}
          {load.bookingCancelledAt &&
            ` ${B.lastCancelledAt} ${formatDateTime(load.bookingCancelledAt)}`}
          : {load.bookingCancelReason}
        </Alert>
      )}
      <BookingInfo load={load} />
      {(rebook || cancelBooking || driver) && (
        <div className="mt-4 flex justify-start">
          {/* Luật split-button: MỘT nút chính + "▾" cho việc phụ; huỷ (phá huỷ) đặt cuối */}
          <SplitActions
            primary={primary}
            menuLabel={B.moreActions}
            hasMenu={secondary.some(Boolean)}
          >
            {secondary}
          </SplitActions>
        </div>
      )}
    </section>
  );
}
