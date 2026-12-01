import { describe, expect, it } from "vitest";

import {
  emptyPickupPointRow,
  pickupPointBodies,
  pickupPointRowsFrom,
  pickupPointSignature,
  withPickedPlace,
  withTypedAddress,
} from "./carrier-pickup-rows";

import type { PickupPointRow } from "./carrier-pickup-rows";

const GEO = { latitude: 21.180561, longitude: 105.76239, geoSource: "GOONG" as const };
const PICKED = "KCN Quang Minh, Mê Linh, Hà Nội";
const point = (patch: Partial<PickupPointRow> = {}): PickupPointRow => ({
  ...emptyPickupPointRow(),
  warehouseId: "wh-1",
  provinceCode: "79",
  address: PICKED,
  ...patch,
});

describe("toạ độ điểm lấy hàng (kltn-docs 09 BR-29, 18 BR-13)", () => {
  it("thân gửi có đủ latitude / longitude / geoSource sau khi chọn gợi ý", () => {
    expect(pickupPointBodies([point({ geo: GEO })])[0]).toEqual({
      warehouseId: "wh-1",
      provinceCode: "79",
      address: PICKED,
      contactName: undefined,
      contactPhone: undefined,
      latitude: 21.180561,
      longitude: 105.76239,
      geoSource: "GOONG",
    });
  });

  it("gõ tay (không chọn) → thân gửi không có trường toạ độ nào — không chặn lưu", () => {
    const body = pickupPointBodies([point({ address: "Lô CN3 KCN Quang Minh" })])[0];
    expect(body).not.toHaveProperty("latitude");
    expect(body).not.toHaveProperty("longitude");
    expect(body).not.toHaveProperty("geoSource");
  });

  it("sửa chữ sau khi chọn → toạ độ bị bỏ, thân gửi không còn toạ độ", () => {
    const edited = withTypedAddress(point({ geo: GEO }), `${PICKED}, lô 3`);
    expect(edited.geo).toBeNull();
    expect(pickupPointBodies([edited])[0]).not.toHaveProperty("latitude");
  });

  it("toạ độ tới sau: chỉ gắn khi dòng vẫn đúng chữ đã chọn; tỉnh khớp thì điền, không thì giữ", () => {
    expect(withPickedPlace(point(), PICKED, GEO, "1")).toMatchObject({
      geo: GEO,
      provinceCode: "1",
    });
    expect(withPickedPlace(point(), PICKED, GEO, null)).toMatchObject({
      geo: GEO,
      provinceCode: "79",
    });
    const retyped = point({ address: "đã gõ lại" });
    expect(withPickedPlace(retyped, PICKED, GEO, "1")).toBe(retyped);
  });

  it("đọc từ BE: đủ ba trường thì có toạ độ, thiếu thì không; chữ ký đổi khi toạ độ đổi", () => {
    const [placed, typed] = pickupPointRowsFrom([
      {
        warehouseId: "w",
        provinceCode: "1",
        address: PICKED,
        ...{ latitude: 21.18, longitude: 105.76, geoSource: "GOONG" as const },
      },
      {
        warehouseId: "v",
        provinceCode: "1",
        address: "a",
        latitude: null,
        longitude: null,
        geoSource: null,
      },
    ]);
    expect(placed.geo).toEqual({ latitude: 21.18, longitude: 105.76, geoSource: "GOONG" });
    expect(typed.geo).toBeNull();
    expect(pickupPointSignature([point()])).not.toBe(pickupPointSignature([point({ geo: GEO })]));
  });
});
