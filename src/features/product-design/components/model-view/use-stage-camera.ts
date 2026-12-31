"use client";

import { useMemo, useState } from "react";
import { Box3 } from "three";

import { findLid } from "../../model3d/lid";
import { boxBounds, framingOf, OPEN_BOX_DIRECTION } from "./camera-views";

import type { Object3D } from "three";
import type { MeasuredModel } from "../../model3d/model-types";
import type { Vec3 } from "./camera-views";
import type { TurnRequest } from "./CameraRig";

/** Where the camera of a stage stands, the turns asked of it, and the lid of a box that opens. */
export function useStageCamera(root: Object3D, model: MeasuredModel) {
  const [request, setRequest] = useState<TurnRequest | null>(null);
  const [lidOpen, setLidOpen] = useState(false);
  const box = model.kind === "parametric-box" ? model : null;
  const canOpen = useMemo(() => box !== null && findLid(root) !== null, [box, root]);
  const framing = useMemo(() => {
    if (box) return framingOf(boxBounds(box, lidOpen));
    root.updateMatrixWorld(true);
    return framingOf(new Box3().setFromObject(root));
  }, [root, box, lidOpen]);
  const turn = (direction: Vec3) =>
    setRequest((current) => ({ direction, nonce: (current?.nonce ?? 0) + 1 }));
  const toggleLid = () => {
    // Opened, the camera goes where the inside shows; closed, it stays on the side it was last sent to.
    if (!lidOpen) turn(OPEN_BOX_DIRECTION);
    setLidOpen(!lidOpen);
  };
  return { request, framing, turn, isBox: box !== null, canOpen, lidOpen, toggleLid };
}
