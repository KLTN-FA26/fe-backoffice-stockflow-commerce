import type { ExtentMm } from "../../types";

const SKEW = 0.45;
const FIT = 26;

/**
 * Hình hộp thu nhỏ đúng tỉ lệ của một hướng đặt (rộng × cao mặt trước, sâu chéo lên phải): nhìn là biết kiện nằm hay đứng,
 * không phải đọc ba con số. Chỉ trang trí (`aria-hidden`), con số vẫn ghi bên cạnh.
 */
export function OrientationIcon({ pose }: { pose: ExtentMm }) {
  const { wMm, hMm, dMm } = pose;
  const longest = Math.max(wMm + dMm * SKEW, hMm + dMm * SKEW) || 1;
  const k = FIT / longest;
  const fw = wMm * k;
  const fh = hMm * k;
  const off = dMm * k * SKEW;
  return (
    <svg
      viewBox={`0 0 ${fw + off} ${fh + off}`}
      width={fw + off}
      height={fh + off}
      aria-hidden
      className="shrink-0 overflow-visible"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinejoin="round"
    >
      <rect x={0} y={off} width={fw} height={fh} fill="currentColor" fillOpacity={0.3} />
      <polygon
        points={`0,${off} ${off},0 ${fw + off},0 ${fw},${off}`}
        fill="currentColor"
        fillOpacity={0.12}
      />
      <polygon
        points={`${fw},${off} ${fw + off},0 ${fw + off},${fh} ${fw},${fh + off}`}
        fill="currentColor"
        fillOpacity={0.5}
      />
    </svg>
  );
}
