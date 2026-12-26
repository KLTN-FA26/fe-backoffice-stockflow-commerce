import { MODEL3D_TEMPLATE_LABELS } from "@/constants/labels-model3d";

import type { PrintAreaCode, ProductKind } from "./model-types";

/** What a person calls a print area. The side walls of a bag are its gussets, those of a box plain faces. */
export function printAreaName(code: PrintAreaCode, kind: ProductKind | null): string {
  const { cupBody, faces, boxFaces } = MODEL3D_TEMPLATE_LABELS;
  if (code === "BODY") return cupBody;
  if (kind === "box" || code === "TOP" || code === "BOTTOM") return boxFaces[code];
  return faces[code];
}
