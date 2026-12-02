"use client";

import { code128Bars } from "@/lib/barcode/code128";

/**
 * Mã vạch Code 128 (bộ B) dạng SVG — vạch theo `currentColor`, giãn ngang theo khung chứa, cao `height` px. Chỉ để
 * xem / đối chiếu trên màn hình; nhãn in thật vẫn do BE dựng PDF. Ký tự không mã hoá được → không vẽ gì.
 */
export function Code128({
  value,
  height = 28,
  quiet = 10,
  label,
  className,
}: {
  value: string;
  height?: number;
  /**
   * Vùng trắng hai bên (module) — chuẩn tối thiểu 10. Đặt 0 khi khung chứa đã có khoảng trắng (vd tem có viền, đệm) để
   * vạch thẳng mép với chữ.
   */
  quiet?: number;
  /** Tên truy cập (vd "Mã vạch BDG-A01-4-A"). */
  label: string;
  className?: string;
}) {
  let layout: ReturnType<typeof code128Bars>;
  try {
    layout = code128Bars(value, quiet);
  } catch {
    return null;
  }
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${layout.modules} 1`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      height={height}
      className={className}
      fill="currentColor"
    >
      {layout.bars.map((bar) => (
        <rect key={bar.x} x={bar.x} y={0} width={bar.width} height={1} />
      ))}
    </svg>
  );
}
