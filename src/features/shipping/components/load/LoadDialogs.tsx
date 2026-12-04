"use client";

import { LOAD_STATUS } from "@/constants";

import { BookingDialog } from "../ftl/BookingDialog";
import { CancelBookingDialog } from "../ftl/BookingConfirmDialogs";
import { DriverDialog } from "../ftl/DriverDialog";
import { MilestoneDialog } from "../ftl/MilestoneDialog";
import { HandoverDialog } from "../handover/HandoverDialog";
import { WaybillDialog } from "../waybill/WaybillDialog";

import type { HandoverRefusal } from "@/features/shipping/errors";
import type { Load } from "@/features/shipping/types";

export type LoadDialogKind =
  | "handover"
  | "book"
  | "cancelBooking"
  | "driver"
  | "waybill"
  | "milestone"
  | null;

/**
 * Hộp thoại của màn chuyến. Gắn với TRẠNG THÁI chuyến, không với quyền: ghi cache sau khi bàn giao / huỷ đổi trạng thái chuyến
 * và hộp thoại tự gỡ — kết quả do callback mức hook của mutation báo.
 */
export function LoadDialogs({
  load,
  dialog,
  onClose,
  onRefused,
  onDone,
}: {
  load: Load;
  dialog: LoadDialogKind;
  onClose: () => void;
  onRefused: (refusal: HandoverRefusal) => void;
  onDone: (load: Load) => void;
}) {
  const booked = load.status === LOAD_STATUS.VEHICLE_BOOKED || load.status === LOAD_STATUS.LOADING;
  // Tick xác nhận bàn giao: chỉ khi đã in bộ chứng từ (keyed theo lần in — in lại thì hộp thoại tick lại từ đầu).
  // LOADING là chuyến cũ lúc triển khai: bàn giao như xe đã đặt (SPEC §4.3).
  if (dialog === "handover" && booked && load.documentPack) {
    return (
      <HandoverDialog
        key={load.documentPack.printId}
        load={load}
        onClose={onClose}
        onRefused={onRefused}
        onDone={onDone}
      />
    );
  }
  // Đặt xe / sửa thông tin đặt xe / huỷ đặt xe — chỉ ở đúng trạng thái của bước
  if (
    dialog === "book" &&
    (load.status === LOAD_STATUS.PLANNED || load.status === LOAD_STATUS.VEHICLE_BOOKED)
  ) {
    return <BookingDialog load={load} onClose={onClose} />;
  }
  if (dialog === "cancelBooking" && load.status === LOAD_STATUS.VEHICLE_BOOKED) {
    return <CancelBookingDialog load={load} onClose={onClose} />;
  }
  // WF4-DRIVER: tài xế chỉ nhập được khi xe đã đặt (BE 409 INVALID_LOAD_TRANSITION sau đó)
  if (dialog === "driver" && booked) return <DriverDialog load={load} onClose={onClose} />;
  // Mã vận đơn: trước khi rời kho là nhập / đổi; sau khi rời kho là sửa kèm lý do (quản lý kho, BR-24)
  if (dialog === "waybill" && (booked || load.status === LOAD_STATUS.DISPATCHED)) {
    return <WaybillDialog load={load} onClose={onClose} />;
  }
  // Ghi mốc hành trình (BR-36): chỉ chuyến đã rời kho
  if (dialog === "milestone" && load.status === LOAD_STATUS.DISPATCHED) {
    return <MilestoneDialog load={load} onClose={onClose} />;
  }
  return null;
}
