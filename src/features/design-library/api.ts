/**
 * Kho mẫu — API layer (docs 12 §4.13). Parse tại biên. Nền và hình thêm / đổi bằng file SVG, mẫu chữ gửi JSON; `version` cũ → 409
 * `OPTIMISTIC_LOCK`.
 */

import { api } from "@/lib/api/client";

import {
  libraryGroupDtoSchema,
  libraryGroupListSchema,
  libraryItemDtoSchema,
  libraryItemPageDtoSchema,
  libraryReadingDtoSchema,
  librarySourceUrlDtoSchema,
  libraryTextDtoSchema,
  libraryTextPageDtoSchema,
} from "./schemas";
import { librarySampleDtoSchema } from "./schemas-samples";

import type {
  DesignLibraryDrawingKind,
  DesignLibraryKind,
  DesignLibraryStatus,
  DesignLibraryTab,
} from "@/constants";
import type { ListQueryParams, PaginatedResponse } from "@/lib/api/query-factory";
import type {
  LibraryEntry,
  LibraryGroup,
  LibraryGroupInput,
  LibraryItem,
  LibraryItemInput,
  LibraryReading,
  LibraryRow,
} from "./types";

const ITEMS = "/design-library-items";
export const TEXTS = "/design-library-texts";
export const SAMPLES = "/design-library-samples";
const GROUPS = "/design-library-groups";
const itemPath = (id: string) => `${ITEMS}/${encodeURIComponent(id)}`;
export const textPath = (id: string) => `${TEXTS}/${encodeURIComponent(id)}`;
export const samplePath = (id: string) => `${SAMPLES}/${encodeURIComponent(id)}`;
/** Đường dẫn và schema của từng tab; hiện / ẩn và xoá thì tab nào cũng như nhau. */
const ENTRIES = {
  BACKGROUND: { path: itemPath, schema: libraryItemDtoSchema },
  ELEMENT: { path: itemPath, schema: libraryItemDtoSchema },
  TEXT: { path: textPath, schema: libraryTextDtoSchema },
  SAMPLE: { path: samplePath, schema: librarySampleDtoSchema },
} as const;
/** Client mặc định gửi JSON: phải nói rõ multipart, nếu không axios đổi FormData thành JSON và mất file. */
const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

export interface LibraryItemListParams extends ListQueryParams {
  kind: DesignLibraryKind;
  groupId?: string;
  status?: DesignLibraryStatus;
  colourCount?: number;
}

export async function listLibraryItems(
  params: LibraryItemListParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<LibraryRow>> {
  if (params.kind === "TEXT") {
    const { data } = await api.get<unknown>(TEXTS, {
      params: { ...params, kind: undefined },
      signal,
    });
    return libraryTextPageDtoSchema.parse(data);
  }
  const { data } = await api.get<unknown>(ITEMS, { params, signal });
  return libraryItemPageDtoSchema.parse(data);
}

/** Đọc thử file SVG, không lưu gì: trả hình đã đọc hoặc mọi lý do file chưa dùng được. */
export async function readLibraryFile(
  file: File,
  kind: DesignLibraryDrawingKind,
  signal?: AbortSignal,
): Promise<LibraryReading> {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post<unknown>(`${ITEMS}/readings`, form, {
    ...MULTIPART,
    params: { kind },
    signal,
  });
  return libraryReadingDtoSchema.parse(data);
}

export const orderOf = (text: string) => (text === "" ? {} : { sortOrder: Number(text) });

export interface CreateLibraryItemInput {
  kind: DesignLibraryDrawingKind;
  file: File;
  values: LibraryItemInput;
}

/** Thêm mẫu (201): mẫu mới luôn đang ẩn. */
export async function createLibraryItem(input: CreateLibraryItemInput): Promise<LibraryItem> {
  const form = new FormData();
  form.append("file", input.file);
  form.append("kind", input.kind);
  form.append("name", input.values.name);
  form.append("groupId", input.values.groupId);
  if (input.values.sortOrder !== "") form.append("sortOrder", input.values.sortOrder);
  const { data } = await api.post<unknown>(ITEMS, form, MULTIPART);
  return libraryItemDtoSchema.parse(data);
}

export async function updateLibraryItem(input: {
  id: string;
  version: number;
  values: LibraryItemInput;
}): Promise<LibraryItem> {
  const { name, groupId, sortOrder } = input.values;
  const { data } = await api.put<unknown>(itemPath(input.id), {
    name,
    groupId,
    ...orderOf(sortOrder),
    version: input.version,
  });
  return libraryItemDtoSchema.parse(data);
}

export async function replaceLibraryDrawing(input: {
  id: string;
  file: File;
  version: number;
}): Promise<LibraryItem> {
  const form = new FormData();
  form.append("file", input.file);
  form.append("version", String(input.version));
  const { data } = await api.put<unknown>(`${itemPath(input.id)}/drawing`, form, MULTIPART);
  return libraryItemDtoSchema.parse(data);
}

export async function setLibraryItemStatus(input: {
  kind: DesignLibraryTab;
  id: string;
  active: boolean;
  version: number;
}): Promise<LibraryEntry> {
  const { path, schema } = ENTRIES[input.kind];
  const action = input.active ? "activation" : "deactivation";
  const { data } = await api.post<unknown>(`${path(input.id)}/${action}`, {
    version: input.version,
  });
  return schema.parse(data);
}

export async function deleteLibraryItem(input: {
  kind: DesignLibraryTab;
  id: string;
  version: number;
}): Promise<void> {
  await api.delete(ENTRIES[input.kind].path(input.id), { params: { version: input.version } });
}

/** Link tải file gốc, sống ngắn; BE đặt sẵn tên file để trình duyệt tải về. */
export async function getLibrarySourceUrl(id: string): Promise<string> {
  const { data } = await api.get<unknown>(`${itemPath(id)}/source-url`);
  return librarySourceUrlDtoSchema.parse(data).url;
}

export async function listLibraryGroups(
  kind: DesignLibraryKind,
  signal?: AbortSignal,
): Promise<LibraryGroup[]> {
  const { data } = await api.get<unknown>(GROUPS, { params: { kind }, signal });
  return libraryGroupListSchema.parse(data);
}

export async function createLibraryGroup(input: {
  kind: DesignLibraryKind;
  values: LibraryGroupInput;
}): Promise<LibraryGroup> {
  const { name, sortOrder } = input.values;
  const { data } = await api.post<unknown>(GROUPS, {
    kind: input.kind,
    name,
    ...orderOf(sortOrder),
  });
  return libraryGroupDtoSchema.parse(data);
}

export async function updateLibraryGroup(input: {
  id: string;
  version: number;
  values: LibraryGroupInput;
}): Promise<LibraryGroup> {
  const { name, sortOrder } = input.values;
  const { data } = await api.put<unknown>(`${GROUPS}/${encodeURIComponent(input.id)}`, {
    name,
    ...orderOf(sortOrder),
    version: input.version,
  });
  return libraryGroupDtoSchema.parse(data);
}
