/** API mẫu chữ, phông của màn soạn so với danh sách phông của BE. */

import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

import { JOINED_FONT_CODES, TEXT_TEMPLATE_LIMITS } from "@/constants";

import { api } from "@/lib/api/client";
import { MOCK_DESIGN_FONTS } from "@/lib/api/mock-routes-print-configs";

import { getLibraryText, saveLibraryText } from "../api-texts";
import { libraryTextDtoSchema } from "../schemas";
import { GROUP_GREETING, part, textRow } from "./fixtures";

const ID = textRow().id;
const VALUES = { name: "Hello", groupId: GROUP_GREETING, sortOrder: "" };

afterEach(() => vi.restoreAllMocks());

describe("API mẫu chữ", () => {
  it("mẫu mới gửi POST không version; sửa gửi PUT kèm version; thứ tự trống thì không gửi", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: textRow() });
    const put = vi.spyOn(api, "put").mockResolvedValue({ data: textRow() });
    const drawing = { colours: ["#000000"], parts: [part()] };
    await saveLibraryText({ current: null, values: VALUES, ...drawing });
    const body = { name: "Hello", groupId: GROUP_GREETING, ...drawing };
    expect(post).toHaveBeenCalledWith("/design-library-texts", body);
    await saveLibraryText({ current: { id: ID, version: 2 }, values: VALUES, ...drawing });
    expect(put).toHaveBeenCalledWith(`/design-library-texts/${ID}`, { ...body, version: 2 });
  });

  it("dòng đọc về mang kind TEXT; phần sai hình thì từ chối", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: textRow() });
    expect(await getLibraryText(ID)).toMatchObject({ kind: "TEXT", name: "Hello bạn" });
    const wrong = { ...textRow(), parts: [{ ...part(), align: "justify" }] };
    expect(libraryTextDtoSchema.safeParse(wrong).success).toBe(false);
  });
});

describe("phông", () => {
  const known = MOCK_DESIGN_FONTS.map(({ code, label }) => [code, label]);

  it("màn soạn nạp đúng các phông BE cho dùng, cùng tên", () => {
    // next/font không chạy trong Vitest nên đọc thẳng file khai phông
    const source = readFileSync("src/app/admin/design-library/fonts.ts", "utf8");
    const registry = source.slice(source.indexOf("export const STUDIO_FONTS"));
    const declared = [...registry.matchAll(/"?([a-z-]+)"?: \{\s*label: "([^"]+)"/g)].map(
      ([, code, label]) => [code, label],
    );
    expect(declared.sort()).toEqual([...known].sort());
  });

  it("phông mặc định và các phông liền nét đều có thật", () => {
    const codes = known.map(([code]) => code);
    expect(codes).toEqual(
      expect.arrayContaining([...JOINED_FONT_CODES, TEXT_TEMPLATE_LIMITS.newPart.fontCode]),
    );
  });
});
