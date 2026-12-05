"use client";

import { useEffect, useMemo } from "react";
import { Color, MeshStandardMaterial } from "three";

import { packedCartonParts } from "@/features/warehouse-map/cartons-3d";

import { PartsMesh } from "./PartsMesh";

import type { LayoutShelf } from "@/features/warehouse-map/types";
import type { BinPacking } from "@/lib/domain/bin-packing";
import type { ScenePalette } from "./use-scene-palette";

/** Độ trong của chỗ một chuyến cất đang giữ — thấy được chỗ đã hứa mà không lẫn với thùng thật. */
const RESERVED_OPACITY = 0.35;

/**
 * Thùng carton THẬT trên các kệ (owner 2026-12-05): mỗi hộp trơn là một thùng BE trả về, đúng cỡ mm, ở một chỗ đứng
 * tham khảo (xếp thử) trong khối bin trong suốt — không texture, không tem (owner: thùng không cần chi tiết). Hai
 * thùng sát nhau lệch sắc nhẹ để còn đếm được. `detail` (xem một kệ) vẽ thêm mờ chỗ chuyến cất đang giữ. Không có
 * dữ liệu (đang tải, lỗi, thiếu quyền) → không vẽ gì, không bịa.
 */
export function Cartons3D({
  shelves,
  packing,
  detail = false,
  palette,
}: {
  shelves: readonly LayoutShelf[];
  packing: ReadonlyMap<string, BinPacking> | null | undefined;
  detail?: boolean;
  palette: ScenePalette;
}) {
  const groups = useMemo(() => {
    const cartons = packing ? shelves.flatMap((shelf) => packedCartonParts(shelf, packing)) : [];
    const base = new Color(palette.carton);
    const shades = [
      base.getStyle(),
      base.clone().lerp(new Color(palette.cartonDark), 0.35).getStyle(),
      base.clone().lerp(new Color(palette.cartonLight), 0.3).getStyle(),
    ];
    const asBox = (part: (typeof cartons)[number]) => ({
      ...part,
      rotation: [part.yaw, 0] as [number, number],
    });
    const standing = cartons.filter((part) => part.kind !== "RESERVED");
    return {
      standing: standing.map(asBox),
      colors: standing.map((part) => shades[part.shade] ?? base.getStyle()),
      reserved: detail ? cartons.filter((part) => part.kind === "RESERVED").map(asBox) : [],
    };
  }, [shelves, packing, detail, palette]);

  return (
    <>
      {groups.standing.length > 0 && (
        <PartsMesh parts={groups.standing} colors={groups.colors} roughness={0.85} metalness={0} />
      )}
      {groups.reserved.length > 0 && <ReservedMesh parts={groups.reserved} color={palette.info} />}
    </>
  );
}

function ReservedMesh({
  parts,
  color,
}: {
  parts: Parameters<typeof PartsMesh>[0]["parts"];
  color: string;
}) {
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color,
        transparent: true,
        opacity: RESERVED_OPACITY,
        depthWrite: false,
      }),
    [color],
  );
  useEffect(() => () => material.dispose(), [material]);
  return <PartsMesh parts={parts} materials={material} castShadow={false} />;
}
