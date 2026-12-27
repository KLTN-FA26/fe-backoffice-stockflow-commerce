/** Vì sao mẫu ghép chưa lưu được (docs 12 §4.13, BR-30). UI-only — Backend phải re-check (`LibrarySampleRules`). */

import {
  LIBRARY_SAMPLE_LABELS as S,
  SAMPLE_LAYOUT_ROLES,
  SAMPLE_LIMITS as LIMITS,
  SAMPLE_ROLE_LABELS,
} from "@/constants";

import { contrast } from "./contrast";
import { inkHex, piecesUsed } from "./sample-doc";

import type { SampleDoc } from "./sample-doc";

export type SampleField =
  "name" | "placements" | "pieces" | "colours.B" | "nameInk" | "lineInk" | "labelFill";
export type SampleProblems = Partial<Record<SampleField, string>>;

const P = S.problems;
const isFaint = (one: string, other: string) => contrast(one, other) < LIMITS.minContrast;

/** Lý do đầu tiên của từng ô. Số ngoài khoảng (thứ tự, chỗ chữ) thì ô nhập tự giữ, không vào bản soạn. */
export function sampleProblems(doc: SampleDoc): SampleProblems {
  const { colours, layout, labelFill, nameInk, lineInk } = doc;
  const found: SampleProblems = {};
  const name = doc.name.trim();
  if (name === "") found.name = P.name;
  else if (name.length > LIMITS.nameMax) found.name = P.nameLong;
  if (Object.keys(doc.placements).length === 0) found.placements = P.placements;

  const pieces = piecesUsed(doc);
  const missing = SAMPLE_LAYOUT_ROLES[layout].find(
    ({ role, min }) => pieces.filter((piece) => piece.role === role).length < min,
  );
  if (missing) found.pieces = P.needs(SAMPLE_ROLE_LABELS[missing.role]);

  // BR-30: in ít màu thì mọi thứ in bằng màu B trên nền trắng, nên B luôn phải đọc được trên trắng
  if (isFaint(colours.B, inkHex(colours, "PAPER"))) found["colours.B"] = P.lettersOnWhite;
  const under = layout === "LABEL" ? labelFill : "PAPER";
  const tooFaint = under === "PAPER" ? P.wordsOnWhite : P.wordsOnLabel;
  if (isFaint(inkHex(colours, nameInk), inkHex(colours, under))) found.nameInk = tooFaint;
  if (isFaint(inkHex(colours, lineInk), inkHex(colours, under))) found.lineInk = tooFaint;
  // BR-30: trong khung thì chữ nằm trên nền trống, không có nhãn để tô
  if (layout === "LABEL" && labelFill !== "PAPER" && pieces.some(({ role }) => role === "FRAME"))
    found.labelFill = P.frameOnPaper;
  return found;
}

/** Đủ để studio vẽ được: phần chữ mờ hay chưa đặt tên thì vẫn xem thử được. */
export const isDrawable = ({ pieces, placements }: SampleProblems): boolean =>
  !pieces && !placements;
