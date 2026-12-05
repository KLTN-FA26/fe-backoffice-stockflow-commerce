"use client";

import { useMemo } from "react";

import { Cartons3D } from "./Cartons3D";
import { Racks3D } from "./Racks3D";

import type { LayoutShelf } from "@/features/warehouse-map/types";
import type { BinPacking } from "@/lib/domain/bin-packing";
import type { ScenePalette } from "./use-scene-palette";

/** Tồn theo mã vị trí + tập mã có hàng (để bỏ thùng nhựa rỗng ở bin có hàng) + thùng thật để vẽ. */
interface StockView {
  stock: ReadonlyMap<string, number | null>;
  stocked: ReadonlySet<string>;
  /** Thùng thật theo mã bin (xếp thử của BE); null khi chưa có. */
  packing: ReadonlyMap<string, BinPacking> | null;
}

/**
 * Kệ + thùng hàng: toàn cảnh vẽ cả kho theo tồn cả kho; xem một kệ thì chỉ kệ đó theo tồn của kệ.
 * Lớp toàn cảnh luôn dựng sẵn, xem kệ thì chỉ ẩn đi — thoát ra không phải dựng lại (không giật đúng
 * lúc camera bay về toàn cảnh).
 */
export function ShelvesLayer({
  shelves,
  shelf,
  zoneColors,
  palette,
  overview,
  focus,
  onSelect,
  onHover,
}: {
  shelves: readonly LayoutShelf[];
  /** Kệ đang xem riêng (null = toàn cảnh). */
  shelf: LayoutShelf | null;
  zoneColors: ReadonlyMap<string, string>;
  palette: ScenePalette;
  overview: StockView;
  focus: StockView;
  onSelect: (shelfId: string) => void;
  onHover: (shelfId: string | null) => void;
}) {
  const isolated = useMemo(() => (shelf ? [shelf] : []), [shelf]);
  const common = { zoneColors, palette, onSelect, onHover };
  return (
    <>
      <group visible={!shelf}>
        <Racks3D shelves={shelves} interactive={!shelf} {...common} />
        <Cartons3D shelves={shelves} packing={overview.packing} palette={palette} />
      </group>
      {shelf && (
        <>
          <Racks3D shelves={isolated} {...common} />
          <Cartons3D shelves={isolated} packing={focus.packing} detail palette={palette} />
        </>
      )}
    </>
  );
}
