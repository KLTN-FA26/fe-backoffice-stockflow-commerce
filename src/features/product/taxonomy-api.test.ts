import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { listAllBrands } from "./taxonomy-api";

afterEach(() => vi.restoreAllMocks());

const brand = (code: string) => ({
  brandId: `b-${code}`,
  code,
  name: code,
  slug: code.toLowerCase(),
  active: true,
});

const pageOf = <T>(items: T[], page: number, totalPages: number) => ({
  items,
  page,
  size: 200,
  totalElements: totalPages * 200,
  totalPages,
  hasNext: page + 1 < totalPages,
  hasPrevious: page > 0,
});

describe("listAllBrands — ô chọn tải đủ các trang, không cắt ở 200 dòng đầu", () => {
  it("trang đầu cho totalPages, các trang sau tải song song; size 200", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockResolvedValueOnce({ data: pageOf([brand("A"), brand("B")], 0, 3) })
      .mockResolvedValueOnce({ data: pageOf([brand("C")], 1, 3) })
      .mockResolvedValueOnce({ data: pageOf([brand("D")], 2, 3) });

    const { rows } = await listAllBrands({ active: true, sort: "name,asc" });

    expect(rows.map((r) => r.code)).toEqual(["A", "B", "C", "D"]);
    expect(get).toHaveBeenCalledTimes(3);
    expect(get).toHaveBeenLastCalledWith(
      "/brands",
      expect.objectContaining({ params: expect.objectContaining({ page: 2, size: 200 }) }),
    );
  });

  it("khử trùng theo id khi dữ liệu dịch giữa hai trang", async () => {
    const shifted = brand("B");
    vi.spyOn(api, "get")
      .mockResolvedValueOnce({ data: pageOf([brand("A"), shifted], 0, 2) })
      .mockResolvedValueOnce({ data: pageOf([shifted, brand("C")], 1, 2) });
    const { rows } = await listAllBrands({ active: true });
    expect(rows.map((r) => r.code)).toEqual(["A", "B", "C"]);
  });

  it("chặn trên số trang (không gọi vô hạn nếu BE báo quá nhiều trang)", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: pageOf([brand("B")], 0, 999) });
    const { truncated } = await listAllBrands({ active: true, sort: "name,asc" });
    expect(truncated).toBe(true);
    expect(get).toHaveBeenCalledTimes(25);
  });

  it("chỉ một trang (hasNext false) → một request", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: pageOf([brand("A")], 0, 1) });
    await listAllBrands({});
    expect(get).toHaveBeenCalledTimes(1);
  });
});
