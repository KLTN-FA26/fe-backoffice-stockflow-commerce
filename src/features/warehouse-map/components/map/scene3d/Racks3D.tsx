"use client";

import { useEffect, useMemo } from "react";
import { MeshStandardMaterial } from "three";

import { rackParts } from "@/features/warehouse-map/rack-3d";

import { locationTone, TONE_VAR } from "../tone";
import { BinEdges3D } from "./BinEdges3D";
import { PartsMesh } from "./PartsMesh";
import { uprightMaterial } from "./rack-detail";

import type { RackPart, RackPartKind } from "@/features/warehouse-map/rack-3d";
import type { LayoutShelf } from "@/features/warehouse-map/types";
import type { ScenePalette } from "./use-scene-palette";

/** Khung / giằng là thép SƠN tĩnh điện (ít kim loại: kim loại cao phản chiếu môi trường trắng làm màu sơn bạc đi). */
const STEEL = { brace: { metalness: 0.1, roughness: 0.4 } } as const;
const KINDS: RackPartKind[] = ["upright", "brace", "bin", "pickFace", "closedFace"];
/** Độ trong của tấm chắn mặt không lấy hàng — đủ thấy là "đóng", vẫn nhìn xuyên được vào kệ. */
const CLOSED_OPACITY = 0.28;
/** Độ trong của khối bin — thấy thùng bên trong và kệ phía sau. */
const BIN_OPACITY = 0.22;

/**
 * Mọi kệ của kho vẽ bằng instancing: cột, giằng, khối bin, dấu mặt lấy hàng (BR-08) — mỗi loại MỘT lần vẽ cho cả kho dù có hàng trăm kệ.
 * Khối bin theo màu zone khi dùng được, theo tone trạng thái khi không (BR-16 `effectiveStatus`); trong suốt,
 * không đổ bóng, không ghi chiều sâu để thùng bên trong vẫn hiện.
 */
export function Racks3D({
  shelves,
  zoneColors,
  palette,
  onSelect,
  onHover,
  interactive = true,
}: {
  shelves: readonly LayoutShelf[];
  zoneColors: ReadonlyMap<string, string>;
  palette: ScenePalette;
  onSelect: (shelfId: string) => void;
  onHover: (shelfId: string | null) => void;
  /** `false` khi đang ẩn (xem một kệ khác) — không bắt chuột. */
  interactive?: boolean;
}) {
  // Tính lại chi tiết + màu chỉ khi bố cục / bảng màu đổi — không phải khi xoay camera hay trỏ chuột
  const groups = useMemo(() => {
    const byKind = new Map<RackPartKind, RackPart[]>(KINDS.map((kind) => [kind, []]));
    for (const shelf of shelves)
      for (const part of rackParts(shelf)) byKind.get(part.kind)?.push(part);
    const zoneOf = new Map(
      shelves.map((s) => [s.id, s.zoneId ? zoneColors.get(s.zoneId) : undefined]),
    );
    const binColor = (part: RackPart) =>
      part.binUsable
        ? (zoneOf.get(part.shelfId) ?? palette.info)
        : palette.css(TONE_VAR[locationTone(part.binStatus ?? "")]);
    return KINDS.map((kind) => {
      const parts = byKind.get(kind) ?? [];
      return { kind, parts, colors: kind === "bin" ? parts.map(binColor) : undefined };
    });
  }, [shelves, zoneColors, palette]);

  const materials = useMemo(
    () => ({
      upright: uprightMaterial(palette.steel, palette.wall),
      closedFace: new MeshStandardMaterial({
        color: palette.css(TONE_VAR.danger),
        transparent: true,
        opacity: CLOSED_OPACITY,
        depthWrite: false,
        roughness: 0.6,
      }),
      pickFace: new MeshStandardMaterial({ color: palette.css(TONE_VAR.positive), roughness: 0.7 }),
      bin: new MeshStandardMaterial({
        transparent: true,
        opacity: BIN_OPACITY,
        depthWrite: false,
        roughness: 0.4,
        metalness: 0,
      }),
    }),
    [palette],
  );
  useEffect(
    () => () => {
      materials.upright.map?.dispose();
      materials.upright.alphaMap?.dispose();
      materials.upright.dispose();
      materials.bin.dispose();
      materials.closedFace.dispose();
      materials.pickFace.dispose();
    },
    [materials],
  );

  const bins = groups.find((group) => group.kind === "bin")?.parts ?? [];
  return (
    <>
      <BinEdges3D bins={bins} color={palette.css("--ink-secondary")} />
      {groups.map(({ kind, parts, colors }) =>
        parts.length === 0 ? null : (
          <PartsMesh
            key={kind}
            parts={parts}
            colors={colors}
            color={palette.steel}
            castShadow={kind === "upright" || kind === "brace"}
            {...(kind === "brace" ? STEEL.brace : { materials: materials[kind] })}
            onPick={
              interactive
                ? (index) => {
                    const part = parts[index];
                    if (part) onSelect(part.shelfId);
                  }
                : undefined
            }
            onHover={
              interactive
                ? (index) => onHover(index === null ? null : (parts[index]?.shelfId ?? null))
                : undefined
            }
          />
        ),
      )}
    </>
  );
}
