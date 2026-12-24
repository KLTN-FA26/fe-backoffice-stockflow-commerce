import type { z } from "zod";
import type {
  libraryDrawingDtoSchema,
  libraryGroupDtoSchema,
  libraryGroupInputSchema,
  libraryItemDtoSchema,
  libraryItemInputSchema,
  libraryReadingDtoSchema,
  libraryShapeDtoSchema,
  libraryTextDtoSchema,
  libraryTextPartSchema,
} from "./schemas";

export type LibraryShape = z.infer<typeof libraryShapeDtoSchema>;
export type LibraryDrawingData = z.infer<typeof libraryDrawingDtoSchema>;
export type LibraryItem = z.infer<typeof libraryItemDtoSchema>;
export type LibraryText = z.infer<typeof libraryTextDtoSchema>;
export type LibraryTextPart = z.infer<typeof libraryTextPartSchema>;
/** Một dòng của danh sách, tab nào cũng vậy; `kind` phân biệt. */
export type LibraryRow = LibraryItem | LibraryText;
export type LibraryGroup = z.infer<typeof libraryGroupDtoSchema>;
export type LibraryReading = z.infer<typeof libraryReadingDtoSchema>;
export type LibraryItemInput = z.infer<typeof libraryItemInputSchema>;
export type LibraryGroupInput = z.infer<typeof libraryGroupInputSchema>;
