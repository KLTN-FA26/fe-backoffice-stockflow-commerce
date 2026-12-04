"use client";

import { Ban, Pencil, UserRound } from "lucide-react";

import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { hasLoadAction } from "@/features/shipping/lifecycle";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import { BookingInfo } from "./BookingInfo";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";

const B = UI_LABELS.shipping.ftl.booking;

export type BookingDialogKind = "book" | "cancelBooking" | "driver";

/**
 * Đặt xe của một xe trong kế hoạch (docs 09 §4.2 bước 5): hãng, biển số, tài xế đã đặt ở ngoài hệ thống. Việc chính của từng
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
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {rebook && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!!rebook.disabledReason}
              title={rebook.disabledReason}
              onClick={() => onOpen("book")}
            >
              <Pencil className="size-3.5" /> {B.rebook}
            </Button>
          )}
          {driver && (
            <Button type="button" size="sm" variant="outline" onClick={() => onOpen("driver")}>
              <UserRound className="size-3.5" /> {load.driverName ? B.editDriver : B.enterDriver}
            </Button>
          )}
          {cancelBooking && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onOpen("cancelBooking")}
            >
              <Ban className="size-3.5" /> {B.cancel}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
