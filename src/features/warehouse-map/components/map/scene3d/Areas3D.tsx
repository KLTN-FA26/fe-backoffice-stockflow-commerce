"use client";

import { Html } from "@react-three/drei";

import { LOCATION_STATUS, WAREHOUSE_MAP_3D as R } from "@/constants";

import { boxOf } from "@/features/warehouse-map/selectors";

import { locationTone, TONE_VAR } from "../tone";
import { AreaProps3D } from "./AreaProps3D";

import type { ThreeEvent } from "@react-three/fiber";
import type { LayoutArea } from "@/features/warehouse-map/types";
import type { ScenePalette } from "./use-scene-palette";

/** Độ phủ của mặt khu: đủ thấy màu xanh trên sàn, vẫn thấy lưới sàn. */
const AREA_OPACITY = 0.28;

/**
 * Khu vực là mặt sàn phẳng tô xanh lá, viền cùng màu (owner 2026-12-05), thiết bị đặc trưng theo loại khu (AreaProps3D) để nhận ra khu;
 * không khối vật cản. Vật cản phẳng màu trung tính (không đi qua được); vị trí không ACTIVE theo tone
 * `effectiveStatus`. Nhãn tên luôn hiện (khu vực ít).
 */
export function Areas3D({
  areas,
  selectedId,
  palette,
  onSelect,
}: {
  areas: readonly LayoutArea[];
  selectedId: string | null;
  palette: ScenePalette;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      {areas.map((area) => {
        const b = boxOf(area.footprint);
        const active = area.effectiveStatus === LOCATION_STATUS.ACTIVE;
        const tone = !active
          ? palette.css(TONE_VAR[locationTone(area.effectiveStatus)])
          : area.obstacle
            ? palette.css(TONE_VAR.neutral)
            : palette.css(TONE_VAR.positive);
        const selected = area.id === selectedId;
        const t = R.tape;
        // Bốn dải băng keo: [tâm x, tâm z, rộng, sâu]
        const strips: [number, number, number, number][] = [
          [b.x + b.w / 2, b.y + t / 2, b.w, t],
          [b.x + b.w / 2, b.y + b.h - t / 2, b.w, t],
          [b.x + t / 2, b.y + b.h / 2, t, b.h],
          [b.x + b.w - t / 2, b.y + b.h / 2, t, b.h],
        ];
        const select = (event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onSelect(area.id);
        };
        return (
          <group key={area.id}>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[b.x + b.w / 2, 0.004, b.y + b.h / 2]}
              onClick={select}
              receiveShadow
            >
              <planeGeometry args={[b.w, b.h]} />
              <meshStandardMaterial
                color={selected ? palette.info : tone}
                transparent
                opacity={selected ? 0.35 : AREA_OPACITY}
                depthWrite={false}
              />
            </mesh>
            {strips.map(([x, z, w, d]) => (
              <mesh key={`${x}-${z}`} position={[x, 0.006, z]} receiveShadow>
                <boxGeometry args={[w, 0.004, d]} />
                <meshStandardMaterial color={selected ? palette.info : tone} roughness={0.6} />
              </mesh>
            ))}
            <Html position={[b.x + b.w / 2, 0.05, b.y + b.h / 2]} center zIndexRange={[10, 0]}>
              <span className="bg-bg-surface/90 text-ink-secondary pointer-events-none rounded-(--r-sm) px-1 text-xs whitespace-nowrap">
                {area.name}
              </span>
            </Html>
          </group>
        );
      })}
      <AreaProps3D areas={areas} palette={palette} />
    </>
  );
}
