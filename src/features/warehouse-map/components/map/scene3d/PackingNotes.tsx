"use client";

import { UI_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

const S = UI_LABELS.warehouseMap.map.scene;

/** Trạng thái thùng thật của kệ đang xem — đọc từ xếp thử của BE (owner 2026-12-05). */
export interface FocusPacking {
  /** Thiếu quyền đọc thùng — không gọi API, phải nói ra thay vì để kệ trông như trống. */
  forbidden: boolean;
  isLoading: boolean;
  isError: boolean;
  gaps: { countedBins: number; undrawableBins: number; undrawnCartons: number } | null;
}

/**
 * Điều thẻ kệ phải nói vì cảnh 3D không vẽ: thiếu quyền xem thùng, thùng chưa tải / lỗi, ô đang kiểm kê mù (docs 20 BR-07), ô thiếu kích
 * thước, thùng không có chỗ. Không im lặng — người xem phải biết thứ không vẽ (BR-05).
 */
export function PackingNotes({ packing }: { packing: FocusPacking }) {
  if (packing.forbidden) return <p className="text-ink-tertiary">{S.packingForbidden}</p>;
  if (packing.isLoading) return <p className="text-ink-tertiary">{S.packingLoading}</p>;
  if (packing.isError) return <p className="text-danger">{S.packingFailed}</p>;
  const gaps = packing.gaps;
  if (!gaps) return null;
  const notes = [
    gaps.countedBins > 0 && S.packingCounted(formatNumber(gaps.countedBins)),
    gaps.undrawableBins > 0 && S.packingUndrawable(formatNumber(gaps.undrawableBins)),
    gaps.undrawnCartons > 0 && S.packingLeft(formatNumber(gaps.undrawnCartons)),
  ].filter((note): note is string => Boolean(note));
  return (
    <>
      {notes.map((note) => (
        <p key={note} className="text-warning-ink">
          {note}
        </p>
      ))}
    </>
  );
}
