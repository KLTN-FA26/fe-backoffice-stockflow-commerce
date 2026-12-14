/**
 * Shipping — mốc hành trình của chuyến (docs 09 §4.5, BR-51, BR-55; GT-16; hợp đồng P4 §Luật mốc). Hàm thuần: đọc chuyến, không
 * gọi mạng. Quản lý kho nhập thay theo CÙNG luật như app tài xế:
 *
 * | Mốc        | Được khi                                                                                       |
 * | ---------- | ---------------------------------------------------------------------------------------------- |
 * | `DEPARTED` | chuyến `DISPATCHED`, chưa có `DEPARTED`                                                        |
 * | `ARRIVED`  | đã `DEPARTED`; lô trên chuyến còn `HANDED_OVER`; chưa có `ARRIVED` của lô đó (một lần mỗi lô) |
 * | `RETURNED` | đã `DEPARTED`; không còn lô `HANDED_OVER` (BR-55) → chuyến `COMPLETED`                          |
 *
 * UI-only — Backend phải re-check (BR-51, BR-55).
 */

import { LEGACY_TRACKING_MILESTONES, LOAD_STATUS, PACK_SHIPMENT_STATUS } from "@/constants";

import type { JourneyMilestoneCode } from "@/constants";
import type { Load, TrackingMilestone } from "./types";

type JourneyLoad = Pick<Load, "status"> & Partial<Pick<Load, "shipments" | "trackingMilestones">>;

/** Một mốc nhập thay được lúc này; `ARRIVED` luôn kèm lô giao. */
export interface JourneyChoice {
  /** Khoá ổn định của lựa chọn: mã mốc, hoặc `ARRIVED:<shipmentId>`. */
  key: string;
  milestone: JourneyMilestoneCode;
  shipmentId?: string;
  shipmentCode?: string;
}

const LEGACY: readonly string[] = LEGACY_TRACKING_MILESTONES;

/** Mốc cũ (BE #569): Quản lý kho gõ theo giờ bên vận chuyển báo — chỉ đọc. */
export function isLegacyMilestone(entry: Pick<TrackingMilestone, "milestone">): boolean {
  return LEGACY.includes(entry.milestone);
}

/** Giờ bên vận chuyển báo của mốc cũ (hợp đồng P4 `carrierReportedAt`; BE #569 `reportedAt`). */
export function carrierReportedAt(
  entry: Pick<TrackingMilestone, "carrierReportedAt" | "reportedAt">,
): string | null {
  return entry.carrierReportedAt ?? entry.reportedAt ?? null;
}

const milestonesOf = (load: Partial<Pick<Load, "trackingMilestones">>) =>
  load.trackingMilestones ?? [];

/** Lúc xe rời kho (mốc `DEPARTED`); chưa có → null. */
export function departedAt(load: Partial<Pick<Load, "trackingMilestones">>): string | null {
  const entry = milestonesOf(load).find((m) => m.milestone === "DEPARTED");
  return entry ? (entry.recordedAt ?? null) : null;
}

export function hasDeparted(load: Partial<Pick<Load, "trackingMilestones">>): boolean {
  return milestonesOf(load).some((m) => m.milestone === "DEPARTED");
}

/** Lô giao còn `HANDED_OVER` (chưa có kết quả giao) — chặn "Về kho" (BR-55). */
export function pendingShipments(load: Partial<Pick<Load, "shipments">>) {
  return (load.shipments ?? []).filter((s) => s.status === PACK_SHIPMENT_STATUS.HANDED_OVER);
}

/**
 * Các mốc Quản lý kho nhập thay được lúc này (GT-16), theo thứ tự hành trình: Rời kho; Đã tới nơi từng lô còn `HANDED_OVER`
 * chưa tới; Về kho khi không còn lô `HANDED_OVER`. Chuyến không ở `DISPATCHED` (chưa bàn giao / đã về kho / huỷ) → rỗng.
 */
export function journeyChoices(load: JourneyLoad): readonly JourneyChoice[] {
  if (load.status !== LOAD_STATUS.DISPATCHED) return [];
  if (!hasDeparted(load)) return [{ key: "DEPARTED", milestone: "DEPARTED" }];
  const arrived = new Set(
    milestonesOf(load)
      .filter((m) => m.milestone === "ARRIVED")
      .map((m) => m.shipmentId),
  );
  const pending = pendingShipments(load);
  const arrivals: JourneyChoice[] = pending
    .filter((s) => !arrived.has(s.shipmentId))
    .map((s) => ({
      key: `ARRIVED:${s.shipmentId}`,
      milestone: "ARRIVED",
      shipmentId: s.shipmentId,
      shipmentCode: s.code,
    }));
  // BR-55: về kho khi mọi lô trên chuyến đã có kết quả giao
  return pending.length === 0 ? [{ key: "RETURNED", milestone: "RETURNED" }] : arrivals;
}
