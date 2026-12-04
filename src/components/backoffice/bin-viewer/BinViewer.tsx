"use client";

import dynamic from "next/dynamic";

import { BIN_PACKING_LABELS, BIN_PACKING_LIMITS } from "@/constants";

import { Skeleton } from "@/components/shared/Skeleton";

/**
 * Cổng vào khung 3D ô kệ: three + react-three-fiber nặng nên tách chunk, chỉ tải khi mở xem, không chạy trên server.
 * Đừng import `BinViewer3D` trực tiếp — nó kéo cả three vào bundle của trang.
 */
export const BinViewer = dynamic(
  () => import("./BinViewer3D").then((module) => module.BinViewer3D),
  {
    ssr: false,
    loading: () => (
      <Skeleton
        role="status"
        aria-label={BIN_PACKING_LABELS.loading}
        className="w-full"
        style={{ height: BIN_PACKING_LIMITS.viewerHeightPx }}
      />
    ),
  },
);
