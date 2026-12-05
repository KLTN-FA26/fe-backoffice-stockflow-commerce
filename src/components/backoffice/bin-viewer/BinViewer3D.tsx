"use client";

import { Edges, Html, OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";

import { BIN_PACKING_LABELS, BIN_PACKING_LIMITS, BIN_VIEW_KINDS } from "@/constants";

import { binCameraPosition, binScene } from "./bin-scene";
import { BinDimensions } from "./BinDimensions";
import { CartonInfoCard } from "./BinViewerOverlays";
import { useBinSceneColors } from "./use-bin-scene-colors";

import type { BinViewKind } from "@/constants";
import type { BinSceneColors } from "./use-bin-scene-colors";
import type { BinScene, BinViewerBin, BinViewerCarton, SceneBox } from "./bin-scene";

const V = BIN_PACKING_LABELS.viewer;

export interface BinViewer3DProps {
  code: string;
  bin: BinViewerBin;
  cartons: readonly BinViewerCarton[];
  /** Chiều cao khung (px hoặc độ dài CSS). */
  height?: number | string;
}

interface ViewRequest {
  kind: BinViewKind;
  nonce: number;
}

interface OrbitLike {
  target: { set: (x: number, y: number, z: number) => void };
  update: () => void;
}

function isOrbitLike(value: unknown): value is OrbitLike {
  return typeof value === "object" && value !== null && "target" in value && "update" in value;
}

/** Áp góc nhìn nhanh khi `request.nonce` đổi; nằm trong `<Canvas>` vì cần `useThree`. */
function CameraPreset({ request, scene }: { request: ViewRequest | null; scene: BinScene }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls);
  useEffect(() => {
    if (!request) return;
    const [x, y, z] = binCameraPosition(request.kind, scene.cameraDistance, scene.height);
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);
    if (isOrbitLike(controls)) {
      controls.target.set(0, 0, 0);
      controls.update();
    }
    // Chỉ chạy khi có yêu cầu mới — đổi dữ liệu không được giật camera của người đang xoay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);
  return null;
}

/** Khung ô: hộp viền mảnh (nắp nét đứt khi không giới hạn cao) + lưới sàn. */
function BinFrame({ scene, colors }: { scene: BinScene; colors: BinSceneColors }) {
  const { width, height, depth } = scene;
  return (
    <>
      <mesh>
        <boxGeometry args={[width, height, depth]} />
        <meshBasicMaterial color={colors.frame} transparent opacity={0.04} depthWrite={false} />
        <Edges color={colors.frame} />
      </mesh>
      <gridHelper
        key={`${colors.gridMajor}${colors.gridMinor}`}
        args={[Math.max(width, depth), 10, colors.gridMajor, colors.gridMinor]}
        position={[0, -height / 2, 0]}
      />
    </>
  );
}

function CartonBox({
  box,
  colors,
  selected,
  onSelect,
}: {
  box: SceneBox;
  colors: BinSceneColors;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const color =
    box.tone === "incoming"
      ? colors.incoming
      : box.tone === "reserved"
        ? colors.reserved
        : colors.carton;
  const reserved = box.tone === "reserved";
  return (
    <mesh
      position={box.position}
      onClick={(event) => {
        // Chỉ thùng gần camera nhất nhận click, không xuyên xuống thùng phía sau
        event.stopPropagation();
        onSelect(box.id);
      }}
    >
      <boxGeometry args={box.size} />
      <meshStandardMaterial
        color={color}
        transparent={reserved}
        opacity={reserved ? 0.35 : 1}
        depthWrite={!reserved}
        roughness={0.85}
        emissive={colors.incoming}
        emissiveIntensity={selected ? 0.35 : 0}
      />
      <Edges
        color={selected ? colors.incoming : box.tone === "standing" ? colors.cartonEdge : color}
        lineWidth={selected ? 2.5 : 1}
      />
      {box.tone === "incoming" && (
        <Html center position={[0, box.size[1] / 2 + 0.08, 0]} zIndexRange={[20, 0]}>
          <span className="bg-bg-surface/90 text-ink-primary border-border-default rounded border px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[11px] whitespace-nowrap shadow-sm">
            {box.label}
          </span>
        </Html>
      )}
    </mesh>
  );
}

/**
 * Khung 3D chỉ để xem một ô kệ và các thùng BE xếp thử trong đó: thùng đang đứng màu giấy kraft, chỗ chuyến giữ trong
 * suốt, thùng sắp cất tô `--dot-info` kèm LPN. Nặng (three) nên chỉ nạp qua `BinViewer` (next/dynamic, không SSR).
 * Không biết nghiệp vụ: nhận ô + thùng theo mm qua props.
 */
export function BinViewer3D({
  code,
  bin,
  cartons,
  height = BIN_PACKING_LIMITS.viewerHeight,
}: BinViewer3DProps) {
  const colors = useBinSceneColors();
  const scene = useMemo(() => binScene(bin, cartons), [bin, cartons]);
  const [request, setRequest] = useState<ViewRequest | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = cartons.find((carton) => carton.id === selectedId) ?? null;
  const [iso] = useState(() => binCameraPosition("iso", scene.cameraDistance, scene.height));
  return (
    <div
      role="group"
      aria-label={V.ariaLabel(code)}
      className="border-border-default bg-bg-subtle relative w-full overflow-hidden rounded-(--card-radius) border"
      style={{ height, minHeight: height }}
    >
      <div
        role="group"
        aria-label={V.viewGroup}
        className="border-border-default bg-bg-surface/90 absolute top-2 right-2 z-10 flex overflow-hidden rounded-md border text-[11px] shadow-sm"
      >
        {BIN_VIEW_KINDS.map((kind, index) => (
          <button
            key={kind}
            type="button"
            onClick={() => setRequest((cur) => ({ kind, nonce: (cur?.nonce ?? 0) + 1 }))}
            className={`text-ink-secondary hover:bg-bg-muted hover:text-ink-primary px-2 py-1 transition-colors ${
              index > 0 ? "border-border-default border-l" : ""
            }`}
          >
            {V.views[kind]}
          </button>
        ))}
      </div>
      <p className="border-border-default bg-bg-surface/90 text-ink-secondary absolute bottom-2 left-2 z-10 rounded border px-2 py-0.5 text-[11px]">
        {scene.openTop ? `${V.caption} · ${V.openTop}` : V.caption}
      </p>
      <CartonInfoCard carton={selected} onClose={() => setSelectedId(null)} />
      <Canvas
        onPointerMissed={() => setSelectedId(null)}
        camera={{ position: iso, fov: 38 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, preserveDrawingBuffer: true }}
        style={{ height: "100%", width: "100%" }}
      >
        <color attach="background" args={[colors.background]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[6, 10, -6]} intensity={1.1} />
        <directionalLight position={[-6, 4, 6]} intensity={0.35} />
        <BinFrame scene={scene} colors={colors} />
        <BinDimensions scene={scene} bin={bin} />
        {scene.boxes.map((box) => (
          <CartonBox
            key={box.id}
            box={box}
            colors={colors}
            selected={box.id === selectedId}
            onSelect={setSelectedId}
          />
        ))}
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          maxDistance={scene.cameraDistance * 3}
          minDistance={scene.cameraDistance * 0.3}
        />
        <CameraPreset request={request} scene={scene} />
      </Canvas>
    </div>
  );
}
