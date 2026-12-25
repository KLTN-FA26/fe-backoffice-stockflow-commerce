/** Vì sao mẫu chữ chưa lưu được (docs 12 §4.13, BR-28). UI-only — Backend phải re-check (`TextTemplateRules`). */

import { TEXT_TEMPLATE_LABELS as T, TEXT_TEMPLATE_LIMITS as LIMITS } from "@/constants";

import { coloursOf } from "./text-doc";

import type { TextDoc } from "./text-doc";

export function docProblem(doc: TextDoc): string | null {
  const colours = coloursOf(doc).length;
  if (doc.parts.length === 0) return T.problems.empty;
  if (doc.parts.length > LIMITS.maxParts) return T.problems.tooManyParts;
  if (colours > LIMITS.maxColours) return T.problems.tooManyColours(colours);
  if (doc.parts.some((part) => part.content.trim() === "")) return T.problems.blank;
  return null;
}
