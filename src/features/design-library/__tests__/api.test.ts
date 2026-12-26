/** Gọi đúng đường dẫn, tham số và thân mà BE nhận. */

import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import {
  createLibraryItem,
  deleteLibraryItem,
  getLibrarySourceUrl,
  listLibraryItems,
  readLibraryFile,
  replaceLibraryDrawing,
  setLibraryItemStatus,
  updateLibraryGroup,
  updateLibraryItem,
} from "../api";
import { BACKGROUND_GROUPS, DRAWING, GROUP_COFFEE, item, svgFile } from "./fixtures";

const ID = item().id;
const BASE = `/design-library-items/${ID}`;
const VALUES = { name: "Lá", groupId: GROUP_COFFEE, sortOrder: "" };
const formOf = (body: unknown) =>
  body instanceof FormData ? Object.fromEntries(body.entries()) : null;

afterEach(() => vi.restoreAllMocks());

describe("API kho mẫu", () => {
  it("danh sách gửi nguyên tham số", async () => {
    const page = {
      items: [item()],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    };
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: page });
    const params = { kind: "BACKGROUND" as const, colourCount: 2, page: 0, size: 20 };
    expect((await listLibraryItems(params)).items).toHaveLength(1);
    expect(get).toHaveBeenCalledWith("/design-library-items", { params, signal: undefined });
  });

  it("đọc thử và thêm mẫu gửi multipart có file", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValueOnce({ data: { problems: [], drawing: DRAWING } })
      .mockResolvedValueOnce({ data: item({ status: "INACTIVE" }) });
    const file = svgFile();
    await readLibraryFile(file, "ELEMENT");
    expect(post.mock.calls[0]?.[0]).toBe("/design-library-items/readings");
    expect(post.mock.calls[0]?.[2]).toMatchObject({
      params: { kind: "ELEMENT" },
      headers: { "Content-Type": "multipart/form-data" },
    });
    await createLibraryItem({ kind: "ELEMENT", file, values: { ...VALUES, sortOrder: "5" } });
    expect(formOf(post.mock.calls[1]?.[1])).toMatchObject({
      kind: "ELEMENT",
      name: "Lá",
      groupId: GROUP_COFFEE,
      sortOrder: "5",
    });
  });

  it("sửa, thay file, hiện, ẩn, xoá đều kèm version; thứ tự trống thì không gửi", async () => {
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: item() });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: item() });
    const del = vi.spyOn(api, "delete").mockResolvedValue({ data: null });
    await updateLibraryItem({ id: ID, version: 3, values: VALUES });
    expect(put).toHaveBeenCalledWith(BASE, { name: "Lá", groupId: GROUP_COFFEE, version: 3 });
    await replaceLibraryDrawing({ id: ID, version: 3, file: svgFile() });
    expect(put.mock.calls[1]?.[0]).toBe(`${BASE}/drawing`);
    expect(formOf(put.mock.calls[1]?.[1])).toMatchObject({ version: "3" });
    await setLibraryItemStatus({ kind: "BACKGROUND", id: ID, version: 3, active: true });
    await setLibraryItemStatus({ kind: "BACKGROUND", id: ID, version: 4, active: false });
    expect(post.mock.calls.map(([url]) => url)).toEqual([
      `${BASE}/activation`,
      `${BASE}/deactivation`,
    ]);
    await deleteLibraryItem({ kind: "BACKGROUND", id: ID, version: 5 });
    expect(del).toHaveBeenCalledWith(BASE, { params: { version: 5 } });
  });

  it("link tải file gốc và sửa nhóm", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { url: "https://files.example/x.svg", expiresAt: "2026-12-23T00:00:00Z" },
    });
    expect(await getLibrarySourceUrl(ID)).toBe("https://files.example/x.svg");
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: BACKGROUND_GROUPS[0] });
    await updateLibraryGroup({ id: "g-1", version: 1, values: { name: "Lá", sortOrder: "7" } });
    expect(put).toHaveBeenCalledWith("/design-library-groups/g-1", {
      name: "Lá",
      sortOrder: 7,
      version: 1,
    });
  });
});
