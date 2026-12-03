"use client";

import { Map as MapIcon } from "lucide-react";

import { PUTAWAY_EXECUTE_LABELS } from "@/constants";

import { DetailSection } from "@/components/shared/DetailSection";

import { TripInfoSection } from "../trip/TripInfoSection";
import { TripPutawayList } from "./TripPutawayList";

import type { ReactNode } from "react";
import type { PutawayTrip } from "@/features/putaway/types";

const L = PUTAWAY_EXECUTE_LABELS;

/**
 * Màn thực hiện cất hàng (chuyến IN_PROGRESS; WF-05 giao lại, chốt 2026-12-02): đầu trang chuyến (tiến độ đã cất),
 * "Sơ đồ kho" rộng cả bề ngang — chỉ bố cục kho, không lộ trình — rồi danh sách LPN cần cất. Không còn ô nhập mã ô kệ /
 * LPN trên web. `route` (bản đồ + chú thích) do trang ghép (feature bản đồ kho); `actions` là nút đóng chuyến theo quyền.
 */
export function TripExecuteView({
  trip,
  route,
  editable,
  onStale,
  actions,
  note,
}: {
  trip: PutawayTrip;
  route?: { map: ReactNode; legend?: ReactNode };
  editable: boolean;
  onStale: () => void;
  actions?: ReactNode;
  /** Dòng giải thích khi chỉ xem (chuyến của người khác / không có quyền thao tác). */
  note?: string;
}) {
  return (
    <>
      <TripInfoSection trip={trip} />
      <div className="space-y-5">
        {note && <p className="text-ink-secondary text-[0.8125rem]">{note}</p>}
        {route && (
          <DetailSection
            title={L.mapTitle}
            icon={MapIcon}
            iconClassName="text-ink-primary"
            actions={route.legend}
          >
            {route.map}
          </DetailSection>
        )}
        <TripPutawayList trip={trip} editable={editable} onStale={onStale} actions={actions} />
      </div>
    </>
  );
}
