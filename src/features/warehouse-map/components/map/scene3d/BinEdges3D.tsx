"use client";

import { useMemo } from "react";

import { WAREHOUSE_MAP_3D as R } from "@/constants";

import { PartsMesh } from "./PartsMesh";

import type { RackPart } from "@/features/warehouse-map/rack-3d";
import type { BoxPart } from "./PartsMesh";

/** 12 cạnh của khối: trục chạy dọc + hai dấu ±1 của hai trục còn lại. */
const EDGES: Array<{ axis: 0 | 1 | 2; at: [number, number] }> = [0, 1, 2].flatMap((axis) =>
  [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ].map((at) => ({ axis: axis as 0 | 1 | 2, at: at as [number, number] })),
);

/** Thanh viền của một khối bin, quay theo khối (Euler Y như `PartsMesh`). */
export function edgeBars({ position, size, rotation }: BoxPart): BoxPart[] {
  const t = R.binEdge;
  const [cos, sin] = [Math.cos(rotation[0]), Math.sin(rotation[0])];
  return EDGES.map(({ axis, at }) => {
    const others = [0, 1, 2].filter((a) => a !== axis);
    const local: [number, number, number] = [0, 0, 0];
    const box: [number, number, number] = [t, t, t];
    box[axis] = size[axis] + t;
    others.forEach((a, i) => {
      local[a] = ((at[i] ?? 1) * size[a]) / 2;
    });
    const [x, y, z] = local;
    return {
      position: [position[0] + x * cos + z * sin, position[1] + y, position[2] - x * sin + z * cos],
      size: box,
      rotation: [rotation[0], 0],
    };
  });
}

/**
 * Viền đậm của mọi khối bin — thanh mảnh, MỘT `InstancedMesh` cho cả kho: mặt khối trong suốt gần như vô hình,
 * viền cho thấy ranh từng ô (kể cả giữa hai ô cạnh nhau) và khoảng trống giữa hai tầng. Không bắt chuột.
 */
export function BinEdges3D({ bins, color }: { bins: readonly RackPart[]; color: string }) {
  const bars = useMemo(() => bins.flatMap(edgeBars), [bins]);
  if (bars.length === 0) return null;
  return <PartsMesh parts={bars} color={color} roughness={0.6} metalness={0} castShadow={false} />;
}
