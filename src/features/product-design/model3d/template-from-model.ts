// Ported from stockflow-storefront src/features/product-design/engine/model3d/template-from-model.ts
import { MODEL3D_TEMPLATE_LABELS } from "@/constants/labels-model3d";
import { PRINT_TEMPLATE_DEFAULTS } from "@/constants/numbers";

import { boxFaceSize } from "./box-faces";
import { cupSector, isCylindricalCup, trimBoundsOf } from "./cup-sector";
import { BAG_CODES, BOX_CODES, round2 } from "./measure-types";

import type {
  BagModel,
  BoxModel,
  CupModel,
  CustomizationTemplate,
  MeasuredModel,
  PrintArea,
  PrintAreaCode,
} from "./model-types";

/** What a measured model cannot tell: the file rules (spec 2026-11-13 print-config §6). No margins (owner decision 2026-12-01). */
export type TemplateDefaults = {
  minDpi: number;
  allowedFileFormats: string[];
  maxFileSizeMb: number;
};

/**
 * The figures the design mock uses (B34: 300 dpi, PNG/JPG, 50 MB). Real values come from the
 * printer; the convention document leaves them open.
 */
export const DEFAULT_TEMPLATE_DEFAULTS: TemplateDefaults = {
  minDpi: PRINT_TEMPLATE_DEFAULTS.minDpi,
  allowedFileFormats: ["image/png", "image/jpeg"],
  maxFileSizeMb: PRINT_TEMPLATE_DEFAULTS.maxFileSizeMb,
};

const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

function cupArea(model: CupModel): PrintArea {
  const base = {
    code: "BODY" as const,
    name: MODEL3D_TEMPLATE_LABELS.cupBody,
    xMm: 0,
    yMm: 0,
    uvMapping: { meshPart: "body" },
  };
  const sector = isCylindricalCup(model) ? null : cupSector(model);
  const shape: PrintArea["shape"] = sector
    ? {
        type: "annular-sector",
        innerRadiusMm: round2(sector.trimInnerMm),
        outerRadiusMm: round2(sector.trimOuterMm),
        sweepRad: round5(sector.sweepRad),
      }
    : { type: "rect" };
  // The box is the band's own bounding box (BE `CupGeometry.box`): the surface's `areaBounds`.
  const trim = trimBoundsOf(model);
  return {
    ...base,
    widthMm: round2(trim.width),
    heightMm: round2(trim.height),
    shape,
  };
}

const flatArea = (
  code: PrintAreaCode,
  name: string,
  size: { widthMm: number; heightMm: number },
): PrintArea => ({
  code,
  name,
  xMm: 0,
  yMm: 0,
  ...size,
  shape: { type: "rect" },
  uvMapping: { meshPart: code.toLowerCase() },
});

function bagAreas(model: BagModel, present: ReadonlySet<PrintAreaCode>): PrintArea[] {
  const heightMm = model.heightMm - model.topFoldMm - model.bottomMarginMm;
  return BAG_CODES.filter((code) => present.has(code)).map((code) => {
    const widthMm = code === "FRONT" || code === "BACK" ? model.widthMm : model.gussetMm;
    return flatArea(code, MODEL3D_TEMPLATE_LABELS.faces[code], { widthMm, heightMm });
  });
}

function boxAreas(model: BoxModel, present: ReadonlySet<PrintAreaCode>): PrintArea[] {
  return BOX_CODES.filter((code) => present.has(code)).map((code) =>
    flatArea(code, MODEL3D_TEMPLATE_LABELS.boxFaces[code], boxFaceSize(code, model)),
  );
}

function areasOf(model: MeasuredModel, present: ReadonlySet<PrintAreaCode>): PrintArea[] {
  switch (model.kind) {
    case "parametric-cup":
      return [cupArea(model)];
    case "parametric-bag":
      return bagAreas(model, present);
    case "parametric-box":
      return boxAreas(model, present);
  }
}

/**
 * A full template (print areas, file rules) for a measured model, so the page can draw
 * the 2D mould and drive the viewer before any back-office screen exists. A cup gets its one
 * `BODY` area, derived from the measured numbers the way the engine derives it; a bag and a box get a
 * rect for each face the file has (`printMeshes`). The result passes `customizationTemplateSchema`.
 */
export function templateFromModel(
  model: MeasuredModel,
  printMeshes: readonly { printAreaCode: PrintAreaCode }[],
  defaults: Partial<TemplateDefaults> = {},
): CustomizationTemplate {
  const rules = { ...DEFAULT_TEMPLATE_DEFAULTS, ...defaults };
  const printAreas = areasOf(model, new Set(printMeshes.map((mesh) => mesh.printAreaCode)));
  if (printAreas.length === 0) throw new Error("A template needs at least one printed face");
  return {
    templateId: "tpl-model-check",
    code: "MODEL-CHECK",
    name: MODEL3D_TEMPLATE_LABELS.templateName,
    sku: "MODEL-CHECK",
    minDpi: rules.minDpi,
    allowedFileFormats: [...rules.allowedFileFormats],
    maxFileSizeMb: rules.maxFileSizeMb,
    allowedFontCodes: null,
    model,
    printAreas,
  };
}
