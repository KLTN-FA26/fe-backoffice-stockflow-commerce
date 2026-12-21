import {
  INK_MODE_LABELS,
  INK_MODES,
  OVER_LIMIT_POLICIES,
  OVER_LIMIT_POLICY_LABELS,
  PRINT_METHOD_LABELS as L,
  TAPERED_CUP_ARTWORK_DETAILS,
  TAPERED_CUP_ARTWORK_LABELS,
  TAPERED_CUP_ARTWORKS,
  TONE_MODE_LABELS,
  TONE_MODES,
} from "@/constants";

import type { EnumFieldName, FlagFieldName } from "./form-controls";

/** Ô chọn của khối "Mực và màu", theo thứ tự hiện; ô "Tối đa màu" chen sau ô đầu. */
export const INK_ENUMS = [
  { name: "inkMode", label: L.inkMode, options: INK_MODES, labels: INK_MODE_LABELS },
  { name: "toneMode", label: L.toneMode, options: TONE_MODES, labels: TONE_MODE_LABELS },
  {
    name: "overLimitPolicy",
    label: L.overLimitPolicy,
    options: OVER_LIMIT_POLICIES,
    labels: OVER_LIMIT_POLICY_LABELS,
    hint: L.overLimitHint,
  },
  {
    name: "taperedCupArtwork",
    label: L.taperedCupArtwork,
    options: TAPERED_CUP_ARTWORKS,
    labels: TAPERED_CUP_ARTWORK_LABELS,
    details: TAPERED_CUP_ARTWORK_DETAILS,
  },
] as const satisfies readonly {
  name: EnumFieldName;
  label: string;
  options: readonly string[];
  labels: Readonly<Record<string, string>>;
  hint?: string;
  /** Dòng phụ của từng lựa chọn trong danh sách (ô đã chọn chỉ hiện nhãn). */
  details?: Readonly<Record<string, string>>;
}[];

export const INK_FLAGS = [
  { name: "whiteInk", label: L.whiteInk },
  { name: "whiteCounts", label: L.whiteCounts },
  { name: "whiteUnderbase", label: L.whiteUnderbase },
  { name: "specialInks", label: L.specialInks },
] as const satisfies readonly { name: FlagFieldName; label: string }[];
