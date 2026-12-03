"use client";

import { cn } from "cn";

import { UI_LABELS } from "@/constants";

import { formatLWH, passesDoor } from "../../lib/dims";
import { orientationsOf } from "../../lib/empty-spaces";
import { rotateBoxes } from "../../editor/moves";
import { peerRefs } from "../../editor/selectors";

import { OrientationIcon } from "./OrientationIcon";

import type { LayoutOrientation } from "@/constants";
import type { EditVehicle } from "../../editor/types";

const R = UI_LABELS.loadPlan.editor.selection.rotate;

/**
 * Các hướng đặt của kiện đang chọn: hướng hiện tại tô xanh, hướng không vừa chỗ hiện tại bị khoá (thử bằng chính phép xoay
 * của trình soạn nên khớp kết quả thật). Kiện không có cờ xoay (BR-10) không có lựa chọn; chọn lẫn nhiều loại thì không xoay.
 */
export function RotateGrid({
  vehicle,
  selected,
  onRotate,
}: {
  vehicle: EditVehicle;
  selected: readonly string[];
  onRotate: (orientation: LayoutOrientation) => void;
}) {
  const anchor = vehicle.boxes.find((box) => box.ref === selected[0]);
  if (!anchor) return null;
  const uniform = peerRefs(vehicle, anchor.ref);
  if (!selected.every((ref) => uniform.includes(ref)))
    return <p className="text-warning text-xs">{R.mixed}</p>;
  if (!anchor.rotatable) return <p className="text-ink-tertiary text-xs">{R.fixed}</p>;
  const poses = orientationsOf(anchor.origMm, true);
  if (poses.length <= 1) return <p className="text-ink-tertiary text-xs">{R.single}</p>;
  const rows = poses.map((pose) => {
    const current = pose.wMm === anchor.wMm && pose.hMm === anchor.hMm && pose.dMm === anchor.dMm;
    const fits = current || rotateBoxes(vehicle, selected, pose.orientation).ok;
    return { pose, current, fits, doorBlocked: !fits && !passesDoor(pose, vehicle.door) };
  });
  const byDoor = rows.some((row) => row.doorBlocked);
  const bySpace = rows.some((row) => !row.fits && !row.doorBlocked);
  return (
    <div className="space-y-1">
      <p className="text-ink-tertiary text-xs">{R.title}</p>
      <div className="grid grid-cols-3 gap-1">
        {rows.map(({ pose, current, fits, doorBlocked }) => (
          <button
            key={pose.orientation}
            type="button"
            // Hướng hiện tại: tô sẵn và khoá (bấm lại chỉ ra thông báo "đã đang ở hướng này")
            disabled={!fits || current}
            aria-pressed={current}
            title={current ? R.current : fits ? undefined : doorBlocked ? R.blockedDoor : R.noFit}
            onClick={() => onRotate(pose.orientation)}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded border px-1 py-1 font-mono text-[11px] leading-tight",
              current
                ? "border-brand bg-bg-subtle font-semibold"
                : "border-border-default hover:bg-bg-subtle",
              !fits && "text-ink-tertiary cursor-not-allowed line-through opacity-50",
            )}
          >
            <OrientationIcon pose={pose} />
            {formatLWH(pose, "")}
          </button>
        ))}
      </div>
      {(byDoor || bySpace) && (
        <p className="text-ink-tertiary text-xs">
          {byDoor && bySpace ? R.blockedBoth : byDoor ? R.blockedDoor : R.blockedSpace}
        </p>
      )}
    </div>
  );
}
