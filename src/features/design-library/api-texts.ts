/** API mẫu chữ của kho mẫu cho màn soạn (BE `DesignLibraryTextController`); danh sách, hiện / ẩn và xoá đi chung `api.ts`. */

import { api } from "@/lib/api/client";

import { orderOf, textPath, TEXTS } from "./api";
import { libraryTextDtoSchema } from "./schemas";

import type { LibraryItemInput, LibraryText, LibraryTextPart } from "./types";

export async function getLibraryText(id: string, signal?: AbortSignal): Promise<LibraryText> {
  const { data } = await api.get<unknown>(textPath(id), { signal });
  return libraryTextDtoSchema.parse(data);
}

export interface SaveLibraryTextInput {
  /** `null` = mẫu mới (BE luôn để ẩn). */
  current: { id: string; version: number } | null;
  values: LibraryItemInput;
  colours: string[];
  parts: LibraryTextPart[];
}

export async function saveLibraryText(input: SaveLibraryTextInput): Promise<LibraryText> {
  const { current, values, colours, parts } = input;
  const { name, groupId, sortOrder } = values;
  const body = { name, groupId, ...orderOf(sortOrder), colours, parts };
  const { data } = current
    ? await api.put<unknown>(textPath(current.id), { ...body, version: current.version })
    : await api.post<unknown>(TEXTS, body);
  return libraryTextDtoSchema.parse(data);
}
