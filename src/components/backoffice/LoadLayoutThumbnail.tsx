"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { UI_LABELS } from "@/constants";
import { formatNumber, formatPercent } from "@/lib/format";
import { colorMapForLayouts, colorOf } from "@/features/load-planning/lib/palette";
import { useLoadPlanLayouts } from "@/features/load-planning/queries";
import { summarizeLayouts } from "@/features/load-planning/selectors";

import type { LoadLayoutSlot } from "@/features/shipping/components/ftl/PlanVehicleCard";
import type { Layout } from "@/features/load-planning/types";

const T = UI_LABELS.shipping.pack.thumbnail;

/**
 * Ảnh nhỏ TĨNH của sơ đồ xếp một xe: dựng MỘT lần bằng bộ chụp ngoài màn hình của `load-planning` (cùng bộ chụp của phiếu in —
 * three nạp theo yêu cầu, một renderer dùng chung nhả ngay sau khi chụp), không có khung WebGL sống, không xoay được. Lỗi
 * (không có WebGL…) → không có ảnh, vẫn còn số liệu. Bấm ảnh mở sơ đồ chi tiết.
 */
function useLayoutImage(layout: Layout | undefined): string | null {
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => {
    if (!layout) return;
    const control = { cancelled: false };
    // Chụp sau lượt vẽ đầu của trang: ảnh nhỏ không được làm chậm màn chuyến
    const timer = setTimeout(() => {
      void Promise.all([
        import("@/features/load-planning/lib/capture"),
        import("@/features/load-planning/lib/capture-renderer"),
      ])
        .then(([capture, renderer]) => {
          if (control.cancelled) return;
          try {
            const colors = colorMapForLayouts([layout]);
            const view = capture.captureVehicleViews(layout, (box) =>
              colorOf(colors, box.partName),
            );
            setImage(view.left.dataUrl);
          } finally {
            renderer.disposeSharedRenderer();
          }
        })
        .catch(() => undefined);
    }, 0);
    return () => {
      control.cancelled = true;
      clearTimeout(timer);
    };
  }, [layout]);
  return image;
}

export const renderLoadLayout: LoadLayoutSlot = (props) => <LoadLayoutThumbnail {...props} />;

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-ink-tertiary text-xs">{label}</div>
      <div className="text-ink-primary mt-0.5 font-[family-name:var(--font-mono)] text-[0.8125rem] font-medium tabular-nums">
        {value}
      </div>
    </div>
  );
}

function LoadLayoutThumbnail({
  loadPlanId,
  vehicleSeq,
  href,
}: {
  loadPlanId: string;
  vehicleSeq: number;
  href: string;
}) {
  // Quyền `fulfillment-load-plans:READ` đã được `PlanVehicleCard` kiểm trước khi gọi khe. Lỗi tải → không thẻ sơ đồ.
  const layouts = useLoadPlanLayouts(loadPlanId, true);
  const layout = layouts.data?.find((candidate) => candidate.seq === vehicleSeq);
  const image = useLayoutImage(layout);
  if (!layout) return null;
  const summary = summarizeLayouts([layout]);
  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={T.open}
      className="hover:bg-bg-subtle flex shrink-0 items-center gap-4 rounded-[var(--r-sm)] p-1"
    >
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- data URL chụp tại chỗ, không có gì để tối ưu
        <img
          src={image}
          alt={T.alt}
          className="border-border-default h-20 w-auto max-w-44 rounded-[var(--r-sm)] border object-contain"
        />
      )}
      <div className="flex gap-4">
        <Metric label={T.pieces} value={formatNumber(summary.pieces)} />
        <Metric label={T.utilization} value={formatPercent(summary.utilization, 1)} />
        <Metric label={T.weight} value={`${formatNumber(summary.usedWeightKg)} kg`} />
      </div>
    </Link>
  );
}
