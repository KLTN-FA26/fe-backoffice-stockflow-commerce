"use client";

import { Html } from "@react-three/drei";

import { BIN_PACKING_LABELS } from "@/constants";
import { formatDecimal } from "@/lib/format";

import type { BinScene, BinViewerBin, Vec3 } from "./bin-scene";

const V = BIN_PACKING_LABELS.viewer;

const metres = (mm: number) => formatDecimal(mm / 1000, 2);

function EdgeLabel({ position, label }: { position: Vec3; label: string }) {
  return (
    <Html center position={position} zIndexRange={[15, 0]}>
      <span className="bg-bg-surface/90 text-ink-primary border-border-default rounded border px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[11px] whitespace-nowrap tabular-nums shadow-sm">
        {label}
      </span>
    </Html>
  );
}

/**
 * Số đo ô kệ gắn ngay giữa cạnh khung (không vẽ thêm đường): rộng ở cạnh trước-trên, dài ở cạnh phải-đáy, cao ở cạnh
 * đứng trước-trái — các cạnh nhìn thấy từ góc chéo (mặt trước ở z âm). Ô không giới hạn cao thì không ghi cao.
 */
export function BinDimensions({ scene, bin }: { scene: BinScene; bin: BinViewerBin }) {
  const w = scene.width / 2;
  const h = scene.height / 2;
  const d = scene.depth / 2;
  return (
    <>
      <EdgeLabel position={[0, h, -d]} label={V.dimWidth(metres(bin.widthMm))} />
      <EdgeLabel position={[w, -h, 0]} label={V.dimLength(metres(bin.lengthMm))} />
      {bin.heightMm != null && (
        <EdgeLabel position={[-w, 0, -d]} label={V.dimHeight(metres(bin.heightMm))} />
      )}
    </>
  );
}
