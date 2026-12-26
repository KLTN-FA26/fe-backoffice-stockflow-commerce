/**
 * Số liệu máy đo màu ảnh mà BE ghi kèm cờ "Cần soát" lúc gửi lượt (`design_draft.review_flags`, BE
 * `DesignSubmissionService.flags` + `ImageAnalysis`): kiểu ảnh, số mực đo được, các màu đo được, số màu ước tính của cả
 * thiết kế. Từ 2026-12-24 (docs 12 BR-05) khách không khai màu ảnh nữa: `declaredInks` chỉ còn ở cờ của lượt gửi cũ. Cờ giữ nguyên dạng `Map` nên đọc mềm: khoá thiếu / sai kiểu thì bỏ qua.
 */

import { z } from "zod";

import type { DesignPrint } from "./types";

const HEX = /^#[0-9A-Fa-f]{6}$/;
const count = z.number().int().nonnegative();

const readingSchema = z.object({
  measuredTone: z.string().optional().catch(undefined),
  measuredInks: count.optional().catch(undefined),
  declaredInks: count.optional().catch(undefined),
  measuredColours: z
    .array(z.unknown())
    .optional()
    .catch(undefined)
    .transform((list) =>
      (list ?? []).filter((hex): hex is string => typeof hex === "string" && HEX.test(hex)),
    ),
});

export type ColourReading = {
  /** `FLAT` | `CONTINUOUS` | `UNSURE` (BE `ImageTone`); vắng khi ảnh không đo được. */
  tone: string | null;
  measuredInks: number | null;
  declaredInks: number | null;
  colours: string[];
};

/** Số liệu đo của một cờ; null khi cờ không mang số đo ảnh (cờ khác loại, ảnh không đo được). */
export function colourReadingOf(flag: Readonly<Record<string, unknown>>): ColourReading | null {
  const parsed = readingSchema.safeParse(flag.values);
  if (!parsed.success) return null;
  const { measuredTone, measuredInks, declaredInks, measuredColours } = parsed.data;
  if (measuredTone === undefined && measuredInks === undefined && measuredColours.length === 0)
    return null;
  return {
    tone: measuredTone ?? null,
    measuredInks: measuredInks ?? null,
    declaredInks: declaredInks ?? null,
    colours: measuredColours,
  };
}

/**
 * Cờ của một ảnh chỉ có màu trắng dưới cách in không có mực trắng: in ra không có gì (BE `WHITE_AREAS_BARE`,
 * docs 12 BR-05). Khách đã được nhắc và vẫn gửi được, nên người duyệt là người chặn cuối.
 */
export const printsNothing = (flag: Readonly<Record<string, unknown>>): boolean =>
  flag.rule === "WHITE_AREAS_BARE" &&
  z.object({ allWhite: z.literal(true) }).safeParse(flag.values).success;

/** Số màu ước tính của cả thiết kế mà một cờ ghi (`estimated`); null khi không có. */
export function flagEstimate(flag: Readonly<Record<string, unknown>>): number | null {
  const parsed = count.safeParse(flag.estimated);
  return parsed.success ? parsed.data : null;
}

/**
 * Số màu máy đo ước tính khi nó lớn hơn số đã đếm theo lời khai (`countedColours`): lớn nhất trong các cờ. Null khi
 * không cờ nào ước tính hơn — khi đó số đếm đã đủ tin.
 */
export function colourEstimate(print: DesignPrint | null | undefined): number | null {
  if (!print) return null;
  const estimates = print.reviewFlags.map(flagEstimate).filter((n): n is number => n !== null);
  if (estimates.length === 0) return null;
  const most = Math.max(...estimates);
  return most > (print.countedColours ?? 0) ? most : null;
}
