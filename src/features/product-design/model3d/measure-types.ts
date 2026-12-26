// Ported from stockflow-storefront src/features/product-design/engine/model3d/measure-types.ts
/** The upright faces of a bag and of a box. */
export const WALL_CODES = ["FRONT", "BACK", "LEFT", "RIGHT"] as const;
export type WallCode = (typeof WALL_CODES)[number];
export const isWall = (code: string): code is WallCode => WALL_CODES.some((wall) => wall === code);

/** A bag prints on its walls alone. */
export const BAG_CODES = WALL_CODES;

/** A box's lid and base, the two faces only a box has: one of them in a file makes it a box. */
export const PANEL_CODES = ["TOP", "BOTTOM"] as const;
export type PanelCode = (typeof PANEL_CODES)[number];
export const isPanel = (code: string): code is PanelCode =>
  PANEL_CODES.some((panel) => panel === code);

/** A box prints on all six faces, in the order its template lists them. */
export const BOX_CODES = ["TOP", ...WALL_CODES, "BOTTOM"] as const;
export type BoxCode = (typeof BOX_CODES)[number];

/** A cup body measured on its own: the rings of the band, in world millimetres. */
export type BandShape = {
  kind: "band";
  topDiameterMm: number;
  bottomDiameterMm: number;
  topYMm: number;
  bottomYMm: number;
};

/** An upright face measured on its own; `offsetMm` is its plane on its axis (z for FRONT/BACK, x for LEFT/RIGHT). */
export type FaceShape = {
  kind: "face";
  widthMm: number;
  heightMm: number;
  bottomYMm: number;
  offsetMm: number;
  /** signed world position of the face's centre along its width axis (x for FRONT/BACK, z for LEFT/RIGHT) */
  centreMm: number;
};

/** A box's lid or base measured on its own: a level rectangle, `yMm` the height it lies at. */
export type PanelShape = {
  kind: "panel";
  /** across, along the world x */
  widthMm: number;
  /** from front to back, along the world z */
  depthMm: number;
  yMm: number;
  /** signed world position of the centre: 0 on both axes for a panel in the middle of the box */
  centreXMm: number;
  centreZMm: number;
};

export type PrintShape = BandShape | FaceShape | PanelShape;

export const round2 = (n: number) => Math.round(n * 100) / 100;
