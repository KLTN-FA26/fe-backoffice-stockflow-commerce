import { describe, expect, it } from "vitest";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import {
  libraryGroupInputSchema,
  libraryItemDtoSchema,
  libraryItemInputSchema,
  libraryReadingDtoSchema,
} from "../schemas";
import { libraryFileProblem, pageAfterDelete, suggestedName } from "../selectors";
import { DRAWING, GROUP_COFFEE, item, svgFile } from "./fixtures";

const input = (over = {}) => ({
  name: "Hạt cà phê",
  groupId: GROUP_COFFEE,
  sortOrder: "",
  ...over,
});

describe("DTO kho mẫu", () => {
  it("đọc đúng một dòng của BE", () => {
    expect(libraryItemDtoSchema.parse(item())).toEqual(item());
  });
  it("file bị từ chối: BE bỏ hẳn mục drawing", () => {
    const refused = { problems: [{ code: "STROKE", message: "Hình có nét viền." }] };
    expect(libraryReadingDtoSchema.parse(refused).drawing).toBeUndefined();
    expect(libraryReadingDtoSchema.parse({ problems: [], drawing: DRAWING }).drawing).toEqual(
      DRAWING,
    );
  });
});

describe("form mẫu và nhóm", () => {
  it("tên rỗng, tên quá 100 ký tự bị chặn; khoảng trắng hai đầu được bỏ", () => {
    expect(libraryItemInputSchema.safeParse(input({ name: "  " })).success).toBe(false);
    expect(libraryItemInputSchema.safeParse(input({ name: "a".repeat(101) })).success).toBe(false);
    expect(libraryItemInputSchema.parse(input({ name: " Lá " })).name).toBe("Lá");
  });
  it("nhóm bắt buộc; thứ tự để trống được, chữ hoặc số lẻ thì không", () => {
    expect(libraryItemInputSchema.safeParse(input({ groupId: "" })).success).toBe(false);
    expect(libraryItemInputSchema.safeParse(input()).success).toBe(true);
    expect(libraryItemInputSchema.safeParse(input({ sortOrder: "1.5" })).success).toBe(false);
    expect(libraryItemInputSchema.safeParse(input({ sortOrder: "x" })).success).toBe(false);
  });
  it("tên nhóm tối đa 60 ký tự", () => {
    expect(libraryGroupInputSchema.safeParse({ name: "a".repeat(61), sortOrder: "" }).success).toBe(
      false,
    );
  });
});

describe("selectors", () => {
  it("chặn file ngay trên form: sai đuôi, quá 1 MB; đúng 1 MB thì qua", () => {
    expect(libraryFileProblem(svgFile("la.png"))).toBe(L.fileNotSvg);
    expect(libraryFileProblem(svgFile("la.svg", 1024 * 1024 + 1))).toMatch(/tối đa 1 MB/);
    expect(libraryFileProblem(svgFile("LA.SVG", 1024 * 1024))).toBeNull();
  });
  it("tên gợi ý lấy từ tên file", () => {
    expect(suggestedName("hat-ca_phe.svg")).toBe("Hat ca phe");
  });
  it("xoá dòng cuối của trang cuối thì lùi một trang, trang đầu thì đứng yên", () => {
    expect(pageAfterDelete(2, 1)).toBe(1);
    expect(pageAfterDelete(2, 3)).toBe(2);
    expect(pageAfterDelete(0, 1)).toBe(0);
  });
});
