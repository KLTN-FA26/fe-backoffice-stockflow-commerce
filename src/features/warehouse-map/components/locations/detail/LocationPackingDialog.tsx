"use client";

import { useBinPacking } from "@/features/warehouse-map/queries";

import { BinPackingDialog } from "@/components/backoffice/bin-viewer/BinPackingDialog";

/** Ô kệ như đang đứng, xếp thử trong 3D (owner 2026-12-04): thùng trong ô + chỗ chuyến cất giữ. */
export function LocationPackingDialog({
  locationCode,
  onClose,
}: {
  locationCode: string;
  onClose: () => void;
}) {
  const query = useBinPacking(locationCode, true);
  return <BinPackingDialog locationCode={locationCode} query={query} onClose={onClose} />;
}
