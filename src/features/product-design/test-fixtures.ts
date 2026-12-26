/** Shared data of the print configuration tests (the sample cup of `model3d/sample-cup.test.ts`). */
import type { CupModel } from "./model3d";
import type { PrintConfigBody, PrintConfigDto, StoredPrintConfig } from "./types";

export const CUP: CupModel = {
  kind: "parametric-cup",
  topDiameterMm: 90,
  bottomDiameterMm: 60,
  heightMm: 110,
  rimMm: 3,
  bandTopOffsetMm: 6,
  bandBottomOffsetMm: 8,
  material: "paper-white",
};

export const SHA_A = "a".repeat(64);
export const SHA_B = "b".repeat(64);

const FACES = ["FRONT", "BACK", "LEFT", "RIGHT"] as const;

export const CUP_BODY: PrintConfigBody = {
  code: "CUP12-BODY",
  name: "Ly giấy 12oz - thân ly",
  minDpi: 300,
  allowedFileFormats: ["image/png", "image/jpeg"],
  maxFileSizeMb: 50,
  allowedFontCodes: null,
  model: CUP,
  printAreas: [{ code: "BODY", name: "Thân ly" }],
  surfaces: [{ printAreaCode: "BODY", meshName: "print:BODY" }],
};

export const BAG_BODY: PrintConfigBody = {
  ...CUP_BODY,
  code: "BAG-KRAFT",
  model: {
    kind: "parametric-bag",
    widthMm: 240,
    gussetMm: 110,
    heightMm: 310,
    topFoldMm: 30,
    bottomMarginMm: 0,
    material: "kraft-brown",
  },
  printAreas: FACES.map((code) => ({ code, name: code })),
  surfaces: FACES.map((code) => ({ printAreaCode: code, meshName: `print:${code}` })),
};

const BOX_FACES = ["TOP", "FRONT", "BACK", "LEFT", "RIGHT", "BOTTOM"] as const;

export const BOX_BODY: PrintConfigBody = {
  ...CUP_BODY,
  code: "BOX-FACES",
  model: {
    kind: "parametric-box",
    widthMm: 200,
    depthMm: 150,
    heightMm: 80,
    material: "kraft-white",
  },
  printAreas: BOX_FACES.map((code) => ({ code, name: code })),
  surfaces: BOX_FACES.map((code) => ({ printAreaCode: code, meshName: `print:${code}` })),
};

export const storedWith = (hasFile: boolean): StoredPrintConfig => ({
  templateId: "tpl-1",
  version: 3,
  model: CUP,
  hasFile,
  surfaces: [{ printAreaCode: "BODY", meshName: "print:BODY" }],
});

/** `model3d` of a template that has a file, as the BE sends it (`fileName` and `fileChecksum` present). */
export const model3dWithFile = (checksum = SHA_A) => ({
  hasFile: true,
  fileName: "cup.glb",
  fileChecksum: checksum,
  surfaces: [{ printAreaCode: "BODY" as const, meshName: "print:BODY" }],
});

/** `model3d` of a template without a file as the parsed DTO has it. */
export const noModel3d: PrintConfigDto["model3d"] = {
  hasFile: false,
  fileName: null,
  fileChecksum: null,
  surfaces: [],
};

export const glb = (name = "cup.glb", size = 16) => new File([new Uint8Array(size)], name);

/**
 * A BE answer for a stored cup template without a file, as it arrives on the wire (nulls omitted: `model3d` is always
 * there, `fileName` and `fileChecksum` are not).
 */
export const cupWire = {
  templateId: "tpl-1",
  productId: "PRD-001",
  variantId: "SKU-001-WHT-L",
  sku: "SKU-001-WHT-L",
  code: "CUP12-BODY",
  name: "Ly giấy 12oz - thân ly",
  minDpi: 300,
  allowedFileFormats: ["image/png"],
  maxFileSizeMb: 50,
  active: true,
  model: CUP,
  printAreas: [
    {
      code: "BODY",
      name: "Thân ly",
      xMm: 0,
      yMm: 0,
      widthMm: 269.39,
      heightMm: 117.43,
      shape: {
        type: "annular-sector" as const,
        innerRadiusMm: 230.04,
        outerRadiusMm: 327.05,
        sweepRad: 0.84894,
      },
      uvMapping: { meshPart: "print:BODY" },
    },
  ],
  version: 3,
  model3d: { hasFile: false, surfaces: [] },
};

/** `cupWire` parsed the way the API layer does, with `extra` fields on top (a typed DTO for selector tests). */
export const cupDto = (extra: Partial<PrintConfigDto> = {}): PrintConfigDto => ({
  ...cupWire,
  model: CUP,
  allowedFontCodes: null,
  printVersion: null,
  pendingReviewCount: null,
  model3d: noModel3d,
  printAreas: [
    {
      ...cupWire.printAreas[0],
      code: "BODY" as const,
    },
  ],
  ...extra,
});

/** A `.glb` as the screen hands it to a save: the name and the exact bytes that were measured. */
export const glbBytes = (name = "cup.glb", size = 16) => ({
  name,
  bytes: new Uint8Array(size).fill(7).buffer,
});
