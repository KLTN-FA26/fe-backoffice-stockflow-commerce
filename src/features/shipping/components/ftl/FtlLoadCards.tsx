"use client";

import { CarrierBookingNotice } from "./CarrierBookingNotice";
import { ControlledCancelNotice } from "./ControlledCancelNotice";
import { BookingCard } from "./BookingCard";
import { HandoverWarningsNotice } from "./HandoverWarningsNotice";
import { PlanVehicleCard } from "./PlanVehicleCard";
import { TrackingMilestonesCard } from "./TrackingMilestonesCard";
import { LoadWaybillFiles } from "../load/LoadWaybillFiles";
import { WaybillCard } from "../waybill/WaybillCard";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";
import type { BookingDialogKind } from "./BookingCard";

/** Thẻ của chuyến: xe của kế hoạch, đặt xe, mã vận đơn, file vận đơn, cảnh báo bàn giao, mốc hành trình sau khi xe rời kho, nhắc huỷ xe đã đặt ngoài hệ thống. */
export function FtlLoadCards({
  load,
  actions,
  onOpen,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  onOpen: (dialog: BookingDialogKind | "waybill") => void;
}) {
  return (
    <>
      <ControlledCancelNotice load={load} />
      <CarrierBookingNotice load={load} />
      <HandoverWarningsNotice
        warnings={load.handoverWarnings ?? []}
        load={{ loadId: load.loadId, code: load.code }}
      />
      <PlanVehicleCard load={load} />
      <BookingCard load={load} actions={actions} onOpen={onOpen} />
      <WaybillCard load={load} actions={actions} onOpen={() => onOpen("waybill")} />
      <TrackingMilestonesCard load={load} actions={actions} />
      <LoadWaybillFiles load={load} />
    </>
  );
}
