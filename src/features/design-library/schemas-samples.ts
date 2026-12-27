/**
 * Mẫu ghép của kho mẫu (docs 12 §4.13 bước 51–53, BR-30) — BE `DesignLibrarySampleController`. BE bỏ mục null; nét của hình
 * không đi cùng mẫu mà đọc riêng theo khoá (`sampleDrawingDtoSchema`).
 */

import { z } from "zod";

import {
  DESIGN_LIBRARY_SAMPLE,
  DESIGN_LIBRARY_STATUSES,
  SAMPLE_FACES,
  SAMPLE_INKS,
  SAMPLE_LABEL_STYLES,
  SAMPLE_LAYOUTS,
  SAMPLE_ROLES,
} from "@/constants";

import { bePageSchema } from "@/lib/api/page-schema";
import { beUuid } from "@/lib/validation/primitives";

import { libraryShapeDtoSchema, libraryTextPartSchema } from "./schemas";

/** Chỗ cho chữ trong hình, tính theo bề rộng của hình; `bulge` 2 là bầu dục, lớn hơn thì vuông hơn. */
export const sampleRoomSchema = z.object({
  width: z.number(),
  height: z.number(),
  bulge: z.number(),
});

const pieceShape = {
  role: z.enum(SAMPLE_ROLES),
  name: z.string(),
  /** Vai màu của từng màu trong hình (hoặc trong mẫu chữ). */
  inks: z.array(z.enum(SAMPLE_INKS)),
  room: sampleRoomSchema.nullish(),
};
/** Một phần của mẫu: hình (khoá của nét), hoặc bản sao của một mẫu chữ. */
export const samplePieceSchema = z.union([
  z.object({
    ...pieceShape,
    drawingKey: z.string().min(1),
    width: z.number().positive(),
    height: z.number().positive(),
  }),
  z.object({
    ...pieceShape,
    text: z.object({ colours: z.array(z.string()), parts: z.array(libraryTextPartSchema) }),
  }),
]);

const place = z.number().int().nullish();
const ink = z.enum(SAMPLE_INKS);

export const librarySampleDtoSchema = z
  .object({
    id: beUuid,
    name: z.string(),
    layout: z.enum(SAMPLE_LAYOUTS),
    placements: z.object({ CUP: place, BOWL: place, BOX: place, BAG: place }),
    colours: z.object({ A: z.string(), B: z.string(), C: z.string(), D: z.string() }),
    face: z.enum(SAMPLE_FACES),
    nameInk: ink,
    lineInk: ink,
    labelStyle: z.enum(SAMPLE_LABEL_STYLES).nullish(),
    labelFill: ink.nullish(),
    labelLine: ink.nullish(),
    spaced: z.boolean(),
    saySmall: z.boolean(),
    pieces: z.array(samplePieceSchema),
    status: z.enum(DESIGN_LIBRARY_STATUSES),
    version: z.number().int(),
    lastModifiedAt: z.string(),
  })
  .transform((row) => ({ ...row, kind: DESIGN_LIBRARY_SAMPLE }) as const);
export const librarySamplePageDtoSchema = bePageSchema(librarySampleDtoSchema);

export const sampleDrawingDtoSchema = z.object({
  key: z.string(),
  width: z.number().positive(),
  height: z.number().positive(),
  shapes: z.array(libraryShapeDtoSchema),
});
