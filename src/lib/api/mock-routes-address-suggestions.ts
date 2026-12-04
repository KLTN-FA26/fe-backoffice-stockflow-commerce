/**
 * Mock routes — gợi ý địa chỉ Goong qua BE (BE `AddressSuggestionController`, kltn-docs 18 BR-13). Chỉ dùng khi
 * USE_MOCK=true. Như BE: dưới 3 ký tự thì rỗng, không bao giờ lỗi vì Goong; chi tiết không có thì 204.
 * Dữ liệu tĩnh (ví dụ của tài liệu: "36 Trần Duy Hưng", "KCN Quang Minh, Mê Linh") — toạ độ là ví dụ minh hoạ.
 */

import { ADDRESS_SUGGESTION_MIN_CHARS } from "@/constants";

import { registerMockRoute } from "./mock-adapter";
import { noContent, ok } from "./mock-route-utils";
import { readParams, readString } from "./mock-routes-purchase-orders-store";

const PATH = "/geo/address-suggestions";

const PLACES = [
  {
    placeId: "mock-goong/kcn-quang-minh==",
    description: "KCN Quang Minh, Mê Linh, Hà Nội",
    lat: 21.180561,
    lng: 105.76239,
    provinceName: "Hà Nội",
    wardName: "Quang Minh",
  },
  {
    placeId: "mock-goong/36-tran-duy-hung==",
    description: "36 Đường Trần Duy Hưng, Yên Hòa, Hà Nội",
    lat: 21.010998,
    lng: 105.800102,
    provinceName: "Hà Nội",
    wardName: "Yên Hòa",
  },
] as const;

const comparable = (text: string) => text.trim().normalize("NFC").toLocaleLowerCase("vi");

export function registerAddressSuggestionMockRoutes(): void {
  registerMockRoute("GET", PATH, async (config) => {
    const q = comparable(readString(readParams(config).q));
    if (q.length < ADDRESS_SUGGESTION_MIN_CHARS) return ok([]);
    const words = q.split(/\s+/);
    return ok(
      PLACES.filter((p) => words.some((w) => comparable(p.description).includes(w)))
        .slice(0, 5)
        .map(({ placeId, description }) => ({ placeId, description })),
    );
  });
  registerMockRoute("GET", `${PATH}/place`, async (config) => {
    const placeId = readString(readParams(config).placeId);
    const place = PLACES.find((p) => p.placeId === placeId);
    if (!place) return noContent();
    return ok({
      formattedAddress: place.description,
      lat: place.lat,
      lng: place.lng,
      provinceName: place.provinceName,
      wardName: place.wardName,
    });
  });
}
