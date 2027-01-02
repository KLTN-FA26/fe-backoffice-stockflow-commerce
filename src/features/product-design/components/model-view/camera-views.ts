/**
 * Where the camera stands, as plain numbers (no three, no WebGL): framed on the model's real bounding box in
 * millimetres, starting on the front of the product (front +Z; a cup's seam is at the back, −Z), and the "turn to"
 * views, one for each print area (a cup: front and back; a bag or a box: each face it has).
 */
import { DESIGN_ARTWORK_LABELS } from "@/constants/labels-design-artwork";
import { MODEL3D_VIEW_LABELS } from "@/constants/labels-model3d";
import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";

import type { BoxModel, PrintAreaCode, ProductKind } from "../../model3d/model-types";

export type Vec3 = [number, number, number];

/** What of a `Box3` the framing reads (so a test can pass a plain box). */
export interface BoxLike {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
}

export interface Framing {
  centre: Vec3;
  /** Half the diagonal of the box: a sphere that holds the whole model. */
  radius: number;
  /** Half the diagonal of its footprint: how far to the sides the model reaches, whichever way it is turned. */
  reach: number;
  /** How far the camera stands from the centre to see that sphere whole. */
  distance: number;
}

/**
 * The bounds of a box product, closed or with its lid turned up. Worked out from its figures and not read off the loaded
 * tree, whose lid still stands open while one view of it takes the place of another.
 */
export function boxBounds(
  { widthMm, depthMm, heightMm }: Pick<BoxModel, "widthMm" | "depthMm" | "heightMm">,
  lidOpen: boolean,
): BoxLike {
  const turn = lidOpen ? (VIEW.lidOpenDeg * Math.PI) / 180 : 0;
  const hingeZ = -depthMm / 2;
  // The lid's front edge goes round the hinge, up and then back behind it.
  return {
    min: { x: -widthMm / 2, y: 0, z: hingeZ + Math.min(depthMm * Math.cos(turn), 0) },
    max: { x: widthMm / 2, y: heightMm + depthMm * Math.sin(turn), z: depthMm / 2 },
  };
}

/** The sphere of the box and the distance at which it fits the camera's narrower field. */
export function framingOf(box: BoxLike, aspect = 1): Framing {
  const centre: Vec3 = [
    (box.min.x + box.max.x) / 2,
    (box.min.y + box.max.y) / 2,
    (box.min.z + box.max.z) / 2,
  ];
  const reach = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
  const radius = Math.hypot(reach, (box.max.y - box.min.y) / 2);
  const halfVertical = (VIEW.fovDeg * Math.PI) / 360;
  const halfNarrow = Math.min(halfVertical, Math.atan(Math.tan(halfVertical) * aspect));
  return { centre, radius, reach, distance: (radius / Math.sin(halfNarrow)) * VIEW.framingMargin };
}

/**
 * The camera's vertical field (degrees) in a frame of this shape (width / height). A frame that is taller than wide sees
 * less to the sides than up and down: a cup or a bag still fits there, a low, wide box is cut off at both sides unless
 * the field opens up.
 */
export function fieldOfView({ reach, distance }: Framing, aspect: number): number {
  if (!(aspect > 0)) return VIEW.fovDeg;
  const across = Math.asin(Math.min(1, (reach * VIEW.framingMargin) / distance));
  const upright = Math.atan(Math.tan(across) / aspect);
  return Math.max(VIEW.fovDeg, (upright * 360) / Math.PI);
}

/** A unit direction from the centre towards the camera, raised by `elevationDeg` (below 0: looking up from under it). */
function direction(x: number, z: number, elevationDeg: number = VIEW.elevationDeg): Vec3 {
  const lift = (elevationDeg * Math.PI) / 180;
  const flat = Math.hypot(x, z) || 1;
  return [(x / flat) * Math.cos(lift), Math.sin(lift), (z / flat) * Math.cos(lift)];
}

export const FRONT_DIRECTION = direction(0, 1);
/** From the front and well above it: into a box whose lid is up. */
export const OPEN_BOX_DIRECTION = direction(0, 1, VIEW.openBoxElevationDeg);

export function cameraPositionFor({ centre, distance }: Framing, toward: Vec3): Vec3 {
  return [
    centre[0] + toward[0] * distance,
    centre[1] + toward[1] * distance,
    centre[2] + toward[2] * distance,
  ];
}

/** The camera at the start: in front of the product (+Z of the centre), or where the artwork on show is. */
export const startPosition = (framing: Framing, toward: Vec3 = FRONT_DIRECTION): Vec3 =>
  cameraPositionFor(framing, toward);

export type ViewId = keyof typeof MODEL3D_VIEW_LABELS.turn;

export interface ViewTarget {
  id: ViewId;
  label: string;
  direction: Vec3;
}

const target = (id: ViewId, x: number, z: number, elevationDeg?: number): ViewTarget => ({
  id,
  label: MODEL3D_VIEW_LABELS.turn[id],
  direction: direction(x, z, elevationDeg),
});

/** Bag faces, with the side each is seen from (the same sides `printGeometry` faces them to). */
const BAG_VIEWS: readonly [PrintAreaCode, ViewTarget][] = [
  ["FRONT", target("FRONT", 0, 1)],
  ["RIGHT", target("RIGHT", 1, 0)],
  ["BACK", target("BACK", 0, -1)],
  ["LEFT", target("LEFT", -1, 0)],
];

/** Box faces: round the walls as a bag's, then the lid and the base, both seen with the front towards the viewer. */
const BOX_VIEWS: readonly [PrintAreaCode, ViewTarget][] = [
  ["FRONT", target("FRONT", 0, 1)],
  ["RIGHT", target("BOX-RIGHT", 1, 0)],
  ["BACK", target("BACK", 0, -1)],
  ["LEFT", target("BOX-LEFT", -1, 0)],
  ["TOP", target("TOP", 0, 1, VIEW.levelFaceElevationDeg)],
  ["BOTTOM", target("BOTTOM", 0, 1, -VIEW.levelFaceElevationDeg)],
];

/** One view for each print area to look at: a cup has the front and the back (its seam); a bag or a box, each face it has. */
export function viewTargets(kind: ProductKind, codes: readonly PrintAreaCode[]): ViewTarget[] {
  if (kind === "cup") return [target("BODY-front", 0, 1), target("BODY-back", 0, -1)];
  const views = kind === "box" ? BOX_VIEWS : BAG_VIEWS;
  return views.filter(([code]) => codes.includes(code)).map(([, view]) => view);
}

/** A cup's artwork runs all round it: a design is also looked at from both sides. */
const CUP_DESIGN_VIEWS: readonly ViewTarget[] = [
  target("BODY-front", 0, 1),
  target("RIGHT", 1, 0),
  target("BODY-back", 0, -1),
  target("LEFT", -1, 0),
];

/**
 * The same of a cup printed on two sides: its prints stand a quarter of the way round from the seam, one each way
 * (`printFrames` of the storefront's studio), and the first is its front. At +Z there is only the bare cup between them.
 */
const TWO_SIDED_CUP_VIEWS: readonly ViewTarget[] = [
  target("BODY-front", -1, 0),
  target("RIGHT", 0, 1),
  target("BODY-back", 1, 0),
  target("LEFT", 0, -1),
];

/**
 * The views of a customer's design, named shortly ("Trước", "Sau"…): the product is known, only its side is asked. The
 * first is where the view opens. `printLayout` is the one the customer chose (`print.layout`).
 */
export function designViewTargets(
  kind: ProductKind,
  codes: readonly PrintAreaCode[],
  printLayout?: string | null,
): ViewTarget[] {
  const cup = printLayout === "TWO_SIDES" ? TWO_SIDED_CUP_VIEWS : CUP_DESIGN_VIEWS;
  const views = kind === "cup" ? cup : viewTargets(kind, codes);
  return views.map((view) => ({ ...view, label: DESIGN_ARTWORK_LABELS.turn[view.id] }));
}
