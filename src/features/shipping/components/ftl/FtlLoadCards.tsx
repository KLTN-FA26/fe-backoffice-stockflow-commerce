"use client";

import { BookingToCancelNotice } from "./BookingToCancelNotice";
import { HandoverWarningsNotice } from "./HandoverWarningsNotice";
import { PlanVehicleCard } from "./PlanVehicleCard";
import { AssignmentCard } from "../assignment/AssignmentCard";
import { LegacyBookingCard } from "../assignment/LegacyBookingCard";
import { JourneyCard } from "../journey/JourneyCard";
import { IncidentsCard } from "../load/IncidentsCard";

import type { AllowedLoadAction } from "@/features/shipping/lifecycle";
import type { Load } from "@/features/shipping/types";
import type { AssignmentDialogKind } from "../assignment/AssignmentCard";
import type { LoadLayoutSlot } from "./PlanVehicleCard";

/**
 * Thẻ của chuyến: xe của kế hoạch (kèm sơ đồ), xe & tài xế đã phân (XR-2), thông tin đặt xe cũ (chỉ đọc), cảnh báo bàn giao,
 * hành trình (mốc tài xế bấm / nhập thay) và sự cố vận chuyển (BR-53) sau khi bàn giao, nhắc huỷ xe đã đặt ngoài hệ thống (chuyến cũ).
 */
export function FtlLoadCards({
  load,
  actions,
  onOpen,
  layoutSlot,
}: {
  load: Load;
  actions: readonly AllowedLoadAction[];
  onOpen: (dialog: AssignmentDialogKind | "journey" | "incident") => void;
  layoutSlot?: LoadLayoutSlot;
}) {
  return (
    <>
      <BookingToCancelNotice load={load} />
      <HandoverWarningsNotice
        warnings={load.handoverWarnings ?? []}
        load={{ loadId: load.loadId, code: load.code }}
      />
      <PlanVehicleCard load={load} layoutSlot={layoutSlot} />
      <AssignmentCard load={load} actions={actions} onOpen={onOpen} />
      <LegacyBookingCard load={load} />
      <JourneyCard load={load} actions={actions} onAdd={() => onOpen("journey")} />
      <IncidentsCard load={load} actions={actions} onAdd={() => onOpen("incident")} />
    </>
  );
}
