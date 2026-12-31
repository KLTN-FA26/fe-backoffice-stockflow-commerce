/**
 * What the 3D view adds to a loaded model, and the function that takes it away. For each print area of the template
 * it builds a mesh from `printGeometry` carrying a picture of the area's surface as a texture: the numbered grid in place
 * of the file's own mesh, or a customer's artwork over it (`PrintLayer`). The new meshes live in a group of their own, NOT in the loaded tree (whose owner,
 * `use-glb-reading.ts`, measured it and frees it): the caller draws the group beside the tree. Only the visibility of
 * the hidden meshes changes in the tree, and `undoPrintView` gives it back and frees everything that was made.
 * Pure of React and of WebGL (a canvas and a texture need neither a renderer nor a context).
 */
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, SRGBColorSpace } from "three";

import { MODEL3D_VIEW as VIEW } from "@/constants/numbers";

import { printedWidthMm } from "../../model3d/cup-sector";
import { disposeMaterials } from "../../model3d/dispose";
import { findPrintObjects } from "../../model3d/find-print-meshes";
import { readGridColors } from "../../model3d/grid-colors";
import { cellPrefixOf, drawGridTexture, gridPxPerMm } from "../../model3d/grid-texture";
import { printGeometry } from "../../model3d/print-uv";
import { createSurfaces } from "../../model3d/surfaces";

import type { BufferGeometry, Object3D } from "three";
import type { MeasuredModel, PrintAreaCode } from "../../model3d/model-types";
import type { PrintSurface, SurfaceSource } from "../../model3d/surface-types";

/** Paints the grid of a surface on a new canvas; `seamAtMm` is where a cup's print meets its left edge again, `null` for a flat face. */
export type GridPainter = (surface: PrintSurface, seamAtMm: number | null) => HTMLCanvasElement;

export const paintGrid: GridPainter = (surface, seamAtMm) => {
  const canvas = document.createElement("canvas");
  drawGridTexture(canvas, surface, {
    pxPerMm: gridPxPerMm(surface.flatBounds),
    colors: readGridColors(),
    seamAtMm,
    cellPrefix: cellPrefixOf(surface.code),
  });
  return canvas;
};

/** What is laid on the print parts of a model. */
export interface PrintLayer {
  /** The picture of a surface, over its whole product box; `null` where this layer shows nothing. */
  paint: (surface: PrintSurface, seamAtMm: number | null) => HTMLCanvasElement | null;
  material: (texture: CanvasTexture) => MeshBasicMaterial;
  /** The layer stands in for the file's own mesh; otherwise it lies over it and the product's stock shows through. */
  replacesPart: boolean;
  /** The pictures are made for this view and freed with it; otherwise they are the caller's. */
  ownsPictures: boolean;
}

/** The file's own wall can lie in the same place as the print part: win the depth test. */
export const OVER_THE_WALL = {
  polygonOffset: true,
  polygonOffsetFactor: VIEW.gridPolygonOffsetFactor,
  polygonOffsetUnits: VIEW.gridPolygonOffsetUnits,
} as const;

/** The numbered grid, opaque, instead of the file's own print mesh. */
export const gridLayer = (paint: GridPainter = paintGrid): PrintLayer => ({
  paint,
  material: (map) => new MeshBasicMaterial({ map, ...OVER_THE_WALL }),
  replacesPart: true,
  ownsPictures: true,
});

const GRID_LAYER = gridLayer();

export interface ShownPart {
  code: PrintAreaCode;
  /** The file's own mesh this one stands in for or covers: it moves where that one moves. */
  source: Mesh;
  mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  canvas: HTMLCanvasElement;
  texture: CanvasTexture;
  ownsPicture: boolean;
}

export interface PrintViewFailure {
  code: PrintAreaCode;
  /** The author's name of the part, e.g. `print:BODY`. */
  name: string;
  reason: string;
}

export interface PrintView {
  /** The new meshes: draw it next to the loaded tree, with an identity transform. */
  group: Group;
  shown: ShownPart[];
  /** The file's own meshes hidden while a layer stands in for them, with their visibility before. */
  hidden: { mesh: Mesh; wasVisible: boolean }[];
  failures: PrintViewFailure[];
}

export interface BuildPrintViewArgs {
  root: Object3D;
  parts: readonly { printAreaCode: PrintAreaCode }[];
  template: SurfaceSource;
  model: MeasuredModel;
  layer?: PrintLayer;
}

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function buildPrintView({
  root,
  parts,
  template,
  model,
  layer = GRID_LAYER,
}: BuildPrintViewArgs): PrintView {
  root.updateMatrixWorld(true);
  const view: PrintView = { group: new Group(), shown: [], hidden: [], failures: [] };
  const surfaces = createSurfaces(template);
  const wanted = new Set(parts.map((part) => part.printAreaCode));
  const found = findPrintObjects(root);

  for (const code of surfaces.order) {
    const surface = surfaces.byCode[code];
    const own = found.find((object) => object.printAreaCode === code && object.mesh);
    if (!surface || !own?.mesh || !wanted.has(code)) continue;
    const { mesh: fileMesh, name } = own;
    let geometry: BufferGeometry | null = null;
    try {
      const seamAtMm = model.kind === "parametric-cup" ? printedWidthMm(surface) : null;
      const canvas = layer.paint(surface, seamAtMm);
      if (!canvas) continue;
      geometry = printGeometry(fileMesh, { code, surface }, model);
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = VIEW.gridAnisotropy;
      const mesh = new Mesh(geometry, layer.material(texture));
      mesh.name = `grid:${code}`;
      view.group.add(mesh);
      view.shown.push({
        code,
        source: fileMesh,
        mesh,
        canvas,
        texture,
        ownsPicture: layer.ownsPictures,
      });
      if (!layer.replacesPart) continue;
      view.hidden.push({ mesh: fileMesh, wasVisible: fileMesh.visible });
      fileMesh.visible = false;
    } catch (error) {
      geometry?.dispose();
      view.failures.push({ code, name, reason: reasonOf(error) });
    }
  }
  return view;
}

/** Shows what was hidden as it was, and frees every geometry, material and texture the view made. */
export function undoPrintView(view: PrintView): void {
  for (const { mesh, wasVisible } of view.hidden) mesh.visible = wasVisible;
  view.hidden.length = 0;
  for (const { mesh, canvas, ownsPicture } of view.shown) {
    view.group.remove(mesh);
    mesh.geometry.dispose();
    disposeMaterials([mesh.material]);
    if (!ownsPicture) continue;
    canvas.width = 0;
    canvas.height = 0;
  }
  view.shown.length = 0;
}
