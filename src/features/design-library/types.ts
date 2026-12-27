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
import type {
  librarySampleDtoSchema,
  sampleDrawingDtoSchema,
  samplePieceSchema,
  sampleRoomSchema,
} from "./schemas-samples";

export type LibraryShape = z.infer<typeof libraryShapeDtoSchema>;
export type LibraryDrawingData = z.infer<typeof libraryDrawingDtoSchema>;
export type LibraryItem = z.infer<typeof libraryItemDtoSchema>;
export type LibraryText = z.infer<typeof libraryTextDtoSchema>;
export type LibraryTextPart = z.infer<typeof libraryTextPartSchema>;
/** Một dòng của danh sách ba tab Nền, Hình, Chữ; `kind` phân biệt. */
export type LibraryRow = LibraryItem | LibraryText;
export type LibrarySample = z.infer<typeof librarySampleDtoSchema>;
export type LibrarySamplePiece = z.infer<typeof samplePieceSchema>;
export type SampleDrawing = z.infer<typeof sampleDrawingDtoSchema>;
export type SampleRoom = z.infer<typeof sampleRoomSchema>;
/** Mọi thứ trong kho hiện / ẩn / xoá được. */
export type LibraryEntry = LibraryRow | LibrarySample;
export type LibraryGroup = z.infer<typeof libraryGroupDtoSchema>;
export type LibraryReading = z.infer<typeof libraryReadingDtoSchema>;
export type LibraryItemInput = z.infer<typeof libraryItemInputSchema>;
export type LibraryGroupInput = z.infer<typeof libraryGroupInputSchema>;
