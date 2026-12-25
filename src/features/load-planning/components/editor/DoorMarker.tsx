"use client";

import { Html } from "@react-three/drei";
import { DoubleSide } from "three";

import { SCENE_COLORS, UI_LABELS } from "@/constants";

/**
 * Đánh dấu đầu xe PHÍA CỬA (z lớn nhất — hướng "Về phía cửa" của bàn nhích): một mặt cam mờ và nhãn "Cửa xe". Ở góc nhìn
 * chéo, mũi tên lên của bàn nhích đi về phía lòng xe hay phía người xem tuỳ góc, nên cần dấu cố định trong cảnh.
 */
export function DoorMarker({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  return (
    <group position={[0, 0, depth / 2]}>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          color={SCENE_COLORS.door}
          transparent
          opacity={0.16}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <Html
        position={[0, -height / 2, 0.05]}
        center
        zIndexRange={[10, 0]}
        style={{ pointerEvents: "none" }}
      >
        <div className="bg-warning-ink text-ink-inverse pointer-events-none rounded px-2 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap shadow">
          {UI_LABELS.loadPlan.editor.viewport.door}
        </div>
      </Html>
    </group>
  );
}
