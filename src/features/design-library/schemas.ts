/**
 * Kho mẫu của studio (docs 12 §4.13, BR-27) — BE `DesignLibraryItemController` / `DesignLibraryGroupController`. Lớp DTO
 * đọc đúng JSON của BE (mục null bị bỏ), lớp Input là form.
 */

import { z } from "zod";

import {
  DESIGN_LIBRARY_KINDS,
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_LIMITS as LIMITS,
  DESIGN_LIBRARY_STATUSES,
} from "@/constants";

import { bePageSchema } from "@/lib/api/page-schema";
import { beUuid } from "@/lib/validation/primitives";

/** Một nét của hình: `d` chỉ gồm M L C Z tuyệt đối, `slot` là vị trí màu (0–3). */
export const libraryShapeDtoSchema = z.object({
  slot: z.number().int().min(0),
  rule: z.enum(["nonzero", "evenodd"]),
  d: z.string().min(1),
});

/** Hình đã đọc từ file SVG: cạnh dài 1000 đơn vị, `colours[slot]` là màu gốc trong file. */
export const libraryDrawingDtoSchema = z.object({
  key: z.string(),
  width: z.number().positive(),
  height: z.number().positive(),
  shapes: z.array(libraryShapeDtoSchema),
  colours: z.array(z.string()),
});

export const libraryItemDtoSchema = libraryDrawingDtoSchema.extend({
  id: beUuid,
  kind: z.enum(DESIGN_LIBRARY_KINDS),
  groupId: beUuid,
  groupName: z.string(),
  name: z.string(),
  colourCount: z.number().int(),
  status: z.enum(DESIGN_LIBRARY_STATUSES),
  sortOrder: z.number().int(),
  sourceName: z.string().nullish(),
  sourceSize: z.number().nullish(),
  version: z.number().int(),
  lastModifiedAt: z.string(),
});
export const libraryItemPageDtoSchema = bePageSchema(libraryItemDtoSchema);

export const libraryGroupDtoSchema = z.object({
  id: beUuid,
  kind: z.enum(DESIGN_LIBRARY_KINDS),
  name: z.string(),
  sortOrder: z.number().int(),
  itemCount: z.number().int(),
  version: z.number().int(),
});
export const libraryGroupListSchema = z.array(libraryGroupDtoSchema);

/** Kết quả đọc thử file: có `problems` thì không có `drawing` (BE bỏ mục null). */
export const libraryReadingDtoSchema = z.object({
  problems: z.array(z.object({ code: z.string(), message: z.string() })),
  drawing: libraryDrawingDtoSchema.nullish(),
});

export const librarySourceUrlDtoSchema = z.object({ url: z.string(), expiresAt: z.string() });

/** Ô thứ tự: chữ trong form, trống = để BE giữ / tự đặt. */
const orderText = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (/^\d+$/.test(value) && Number(value) <= LIMITS.sortOrderMax),
    {
      message: L.wholeNumber,
    },
  );
const nameText = (max: number) => z.string().trim().min(1, L.required).max(max, L.tooLong(max));

/** Form thêm / sửa mẫu (BE `DesignLibraryItemRequest`). */
export const libraryItemInputSchema = z.object({
  name: nameText(LIMITS.nameMax),
  groupId: z.string().min(1, L.required),
  sortOrder: orderText,
});

/** Form thêm / sửa nhóm (BE `DesignLibraryGroupRequest`). */
export const libraryGroupInputSchema = z.object({
  name: nameText(LIMITS.groupNameMax),
  sortOrder: orderText,
});
