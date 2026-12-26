import type { BoxCode } from "./measure-types";
import type { BoxModel } from "./model-types";

/** The size of one face of a box as it is seen from outside: printed to its edges, so it is the print area as well. */
export function boxFaceSize(code: BoxCode, model: BoxModel): { widthMm: number; heightMm: number } {
  switch (code) {
    case "TOP":
    case "BOTTOM":
      return { widthMm: model.widthMm, heightMm: model.depthMm };
    case "FRONT":
    case "BACK":
      return { widthMm: model.widthMm, heightMm: model.heightMm };
    default:
      return { widthMm: model.depthMm, heightMm: model.heightMm };
  }
}
