"use client";

import { useState } from "react";

import { PUTAWAY_EXECUTE_LABELS } from "@/constants";
import { useSuggestionPacking } from "@/features/putaway/queries";

import { BinPackingDialog } from "@/components/backoffice/bin-viewer/BinPackingDialog";

import { SuggestionPackingButton } from "../detail/SuggestionPackingDialog";

const L = PUTAWAY_EXECUTE_LABELS;

/**
 * Thể tích + kích thước thùng + nút "Xem 3D" (chỗ trống của ô kệ đã ghi trong ô chọn). Kích thước đọc từ kết quả xếp
 * thử ô kệ (thùng sắp cất trong `placed`) — chuyến / bin-options chỉ có thể tích; thùng không lọt ô thì không có số.
 * Cùng một query mở dialog 3D nên bấm xem không gọi lại.
 */
export function TripCartonFit({
  taskId,
  lpn,
  locationCode,
  volume,
}: {
  taskId: string;
  lpn: string;
  /** Ô kệ đang chọn; `null` (đã cất / chưa chọn) → không xếp thử. */
  locationCode: string | null;
  /** Thể tích thùng đã định dạng. */
  volume: string;
}) {
  const [open, setOpen] = useState(false);
  const query = useSuggestionPacking(taskId, locationCode);
  const box = query.data?.placed.find((item) => item.lpn === lpn);
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <span className="text-ink-secondary flex flex-col text-xs whitespace-nowrap tabular-nums">
        <span>{volume}</span>
        {box && (
          <span title={L.cartonSizeTitle} className="text-ink-tertiary">
            {L.cartonSize(box.lengthMm, box.widthMm, box.heightMm)}
          </span>
        )}
      </span>
      {locationCode && (
        <SuggestionPackingButton locationCode={locationCode} onOpen={() => setOpen(true)} />
      )}
      {open && locationCode && (
        <BinPackingDialog
          locationCode={locationCode}
          query={query}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
