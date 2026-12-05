"use client";

import { useMemo } from "react";

import { Cartons3D } from "./Cartons3D";
import { Racks3D } from "./Racks3D";

import type { LayoutShelf } from "@/features/warehouse-map/types";
import type { BinPacking } from "@/lib/domain/bin-packing";
import type { ScenePalette } from "./use-scene-palette";

/** Thùng thật theo mã bin (xếp thử của BE); null khi chưa có. */
type Packing = ReadonlyMap<string, BinPacking> | null;

/**
 * Kệ + thùng hàng: toàn cảnh vẽ cả kho theo thùng cả kho; xem một kệ thì chỉ kệ đó theo thùng của kệ.
 * Lớp toàn cảnh luôn dựng sẵn, xem kệ thì chỉ ẩn đi — thoát ra không phải dựng lại (không giật đúng
 * lúc camera bay về toàn cảnh).
 */
export function ShelvesLayer({
  shelves,
  shelf,
  palette,
  overviewPacking,
  shelfPacking,
  onSelect,
  onHover,
  onPickBin,
}: {
  shelves: readonly LayoutShelf[];
  /** Kệ đang xem riêng (null = toàn cảnh). */
  shelf: LayoutShelf | null;
  palette: ScenePalette;
  overviewPacking: Packing;
  shelfPacking: Packing;
  onSelect: (shelfId: string) => void;
  onHover: (shelfId: string | null) => void;
  /** Bấm bin của kệ đang xem riêng → chi tiết bin. */
  onPickBin?: (binCode: string) => void;
}) {
  const isolated = useMemo(() => (shelf ? [shelf] : []), [shelf]);
  const common = { palette, onSelect, onHover };
  return (
    <>
      <group visible={!shelf}>
        <Racks3D shelves={shelves} interactive={!shelf} {...common} />
        <Cartons3D shelves={shelves} packing={overviewPacking} palette={palette} />
      </group>
      {shelf && (
        <>
          <Racks3D shelves={isolated} onPickBin={onPickBin} {...common} />
          <Cartons3D shelves={isolated} packing={shelfPacking} detail palette={palette} />
        </>
      )}
    </>
  );
}
