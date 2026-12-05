"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useMemo, useState } from "react";

import { LOAD_PLANNING_LIMITS, UI_LABELS } from "@/constants";

import { buildEditorBoxes } from "../../lib/editor-scene";
import { extentOf, formatLWH } from "../../lib/dims";
import { blockToScene, sceneScale } from "../../lib/scene";
import { CameraPreset } from "../viewer/CameraPreset";
import { EmptySpaceBlocks, GussetBlocks } from "../viewer/SpaceBlocks";
import { useSceneTheme } from "../viewer/useSceneTheme";
import { VehicleShell } from "../viewer/VehicleShell";
import { ViewButtons } from "../viewer/ViewButtons";

import { DoorMarker } from "./DoorMarker";
import { EditorBoxes } from "./EditorBoxes";
import { GhostBlocks } from "./GhostBlocks";

import type { ViewKind } from "@/constants";
import type { LandingGhost, Space } from "../../lib/empty-spaces";
import type { BoxTone } from "../../lib/editor-scene";
import type { ColorMap } from "../../lib/palette";
import type { EditVehicle } from "../../editor/types";
import type { ViewRequest } from "../viewer/CameraPreset";

export interface EditorViewportProps {
  vehicle: EditVehicle;
  colorMap: ColorMap;
  /** Chữ đầu nhãn rê chuột theo `ref` kiện (LPN · số đơn). */
  tags?: ReadonlyMap<string, string>;
  tones: ReadonlyMap<string, BoxTone>;
  ghosts: readonly LandingGhost[];
  /** Ô đang chọn bằng bàn phím trong danh sách vị trí: sáng hơn các ô khác. */
  activeGhostId?: string | null;
  /** Khác null = đang xem chỗ trống: kiện mờ thành khung, chỉ nổi các khoảng trống lớn nhất. */
  emptySpaces: readonly Space[] | null;
  /** Khoảng trống đang rê / chọn ở danh sách bên cạnh: nổi hơn các khoảng khác, kèm kích thước. */
  activeSpaceId?: string | null;
  onBoxPick: (ref: string, additive: boolean) => void;
  onGhostPlace: (id: string) => void;
  onBackgroundClick: () => void;
}

const E = UI_LABELS.loadPlan.editor;
const SHRINK = 0.99;

/** Khung 3D của trình soạn xếp tay (react-three-fiber). Nặng (three) nên chỉ nạp qua `EditorViewer` (next/dynamic). */
export function EditorViewport({
  vehicle,
  colorMap,
  tags,
  tones,
  ghosts,
  activeGhostId = null,
  emptySpaces,
  activeSpaceId = null,
  onBoxPick,
  onGhostPlace,
  onBackgroundClick,
}: EditorViewportProps) {
  const theme = useSceneTheme();
  const [view, setView] = useState<ViewRequest | null>(null);
  const extent = useMemo(() => extentOf(vehicle.innerMm), [vehicle.innerMm]);
  const scale = sceneScale(extent);
  const boxes = useMemo(
    () => buildEditorBoxes(vehicle.boxes, extent, scale, colorMap, tags),
    [vehicle.boxes, extent, scale, colorMap, tags],
  );
  const gussets = useMemo(
    () => vehicle.gussets.map((g, i) => ({ id: `gusset-${i}`, ...blockToScene(g, extent, scale) })),
    [vehicle.gussets, extent, scale],
  );
  const ghostBlocks = useMemo(
    () => ghosts.map((g) => ({ id: g.id, ...blockToScene(g, extent, scale, SHRINK) })),
    [ghosts, extent, scale],
  );
  const emptyBlocks = useMemo(
    () =>
      (emptySpaces ?? []).map((s) => ({
        id: s.id,
        label: formatLWH(s),
        ...blockToScene(s, extent, scale, SHRINK),
      })),
    [emptySpaces, extent, scale],
  );
  const [width, height, depth] = [extent.wMm * scale, extent.hMm * scale, extent.dMm * scale];
  const distance = Math.max(width, height, depth) * 1.35;
  const requestView = (kind: ViewKind) =>
    setView((current) => ({ kind, nonce: (current?.nonce ?? 0) + 1 }));

  return (
    <div
      role="group"
      aria-label={E.viewport.aria(vehicle.code)}
      className="border-border-default bg-bg-subtle relative w-full overflow-hidden border"
      style={{ height: LOAD_PLANNING_LIMITS.editorViewerHeightCss }}
    >
      <ViewButtons onSelect={requestView} />
      <Canvas
        camera={{ position: [distance, distance * 0.75, distance], fov: 38 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true }}
        style={{ height: "100%", width: "100%" }}
        onPointerMissed={onBackgroundClick}
      >
        <color attach="background" args={[theme.background]} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[8, 10, 6]} intensity={1.1} />
        <directionalLight position={[-8, 4, -6]} intensity={0.35} />
        <VehicleShell width={width} height={height} depth={depth} theme={theme} />
        {/* Xem chỗ trống: kiện vẫn có (mờ, không bấm được) để biết khoảng trống nằm cạnh kiện nào */}
        <EditorBoxes boxes={boxes} tones={tones} onPick={onBoxPick} faint={emptySpaces !== null} />
        {emptySpaces !== null && <EmptySpaceBlocks blocks={emptyBlocks} activeId={activeSpaceId} />}
        <DoorMarker width={width} height={height} depth={depth} />
        <GussetBlocks blocks={gussets} />
        <GhostBlocks blocks={ghostBlocks} activeId={activeGhostId} onPlace={onGhostPlace} />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          maxDistance={distance * 3}
          minDistance={distance * 0.35}
        />
        <CameraPreset request={view} distance={distance} sceneHeight={height} />
      </Canvas>
    </div>
  );
}
