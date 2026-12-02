import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import {
  fetchAddressPlace,
  fetchAddressSuggestions,
  geoOfPlace,
  matchDivisionByName,
} from "./address-suggestions";

afterEach(() => vi.restoreAllMocks());

const PROVINCES = [
  { value: "1", label: "Thành phố Hà Nội" },
  { value: "79", label: "Thành phố Hồ Chí Minh" },
  { value: "33", label: "Tỉnh Hưng Yên" },
];

describe("matchDivisionByName (18 BR-13: chỉ khớp đúng một mục)", () => {
  it("khớp nguyên tên, không phân biệt hoa thường / khoảng trắng / dạng Unicode", () => {
    expect(matchDivisionByName("  thành phố hà nội ", PROVINCES)).toBe("1");
    // "ộ" dạng tổ hợp (o + dấu) vẫn là chữ đó
    expect(matchDivisionByName("Thành phố Hà Nội", PROVINCES)).toBe("1");
  });

  it("không bỏ tiền tố, không khớp gần đúng: 'Hà Nội' ≠ 'Thành phố Hà Nội'", () => {
    expect(matchDivisionByName("Hà Nội", PROVINCES)).toBeNull();
    expect(matchDivisionByName("Hưng Yên", PROVINCES)).toBeNull();
  });

  it("trống, không khớp hay khớp nhiều mục → null (người dùng tự chọn)", () => {
    expect(matchDivisionByName(null, PROVINCES)).toBeNull();
    expect(matchDivisionByName(" ", PROVINCES)).toBeNull();
    expect(
      matchDivisionByName("Xã A", [
        { value: "a", label: "Xã A" },
        { value: "b", label: "xã a" },
      ]),
    ).toBeNull();
  });
});

describe("gọi BE — không bao giờ ném lỗi ra ô địa chỉ", () => {
  it("gợi ý: gửi q qua params; lỗi mạng / 403 / dữ liệu sai dạng → []", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({
      data: [{ placeId: "p1/a==", description: "KCN Quang Minh" }],
    });
    expect(await fetchAddressSuggestions("KCN")).toEqual([
      { placeId: "p1/a==", description: "KCN Quang Minh" },
    ]);
    expect(get).toHaveBeenCalledWith(
      "/geo/address-suggestions",
      expect.objectContaining({ params: { q: "KCN" } }),
    );

    get.mockRejectedValueOnce(new Error("403"));
    expect(await fetchAddressSuggestions("KCN")).toEqual([]);
    get.mockResolvedValueOnce({ data: "<html>" });
    expect(await fetchAddressSuggestions("KCN")).toEqual([]);
  });

  it("chi tiết: placeId (có '/') đi qua query; 204 / lỗi → null; có toạ độ → nguồn GOONG", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        formattedAddress: "KCN Quang Minh",
        lat: 21.180561,
        lng: 105.76239,
        provinceName: "Hà Nội",
      },
    });
    const place = await fetchAddressPlace("p1/a==");
    expect(get).toHaveBeenCalledWith("/geo/address-suggestions/place", {
      params: { placeId: "p1/a==" },
    });
    expect(place && geoOfPlace(place)).toEqual({
      latitude: 21.180561,
      longitude: 105.76239,
      geoSource: "GOONG",
    });

    get.mockResolvedValueOnce({ data: null }); // 204: client gives no body
    expect(await fetchAddressPlace("p1")).toBeNull();
    get.mockRejectedValueOnce(new Error("network"));
    expect(await fetchAddressPlace("p1")).toBeNull();
  });
});
