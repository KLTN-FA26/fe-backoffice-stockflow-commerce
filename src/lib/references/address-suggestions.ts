/**
 * Gợi ý địa chỉ khi gõ (kltn-docs 18 BR-13) — dùng chung cho mọi ô địa chỉ (điểm lấy hàng của bên vận chuyển, …), nên ở `lib/` thay
 * vì một feature. Gọi BE (`/geo/address-suggestions`), BE gọi Goong: khoá không bao giờ tới trình duyệt.
 *
 * Không bao giờ báo lỗi vì gợi ý: BE trả danh sách rỗng / 204 khi Goong lỗi hay chưa cấu hình; lỗi mạng hay 403 ở đây
 * cũng thành "không có gợi ý" (bắt trong `queryFn`, không tới toast hay bộ làm mới quyền) — ô vẫn là ô nhập thường.
 */

import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import {
  ADDRESS_GEO_SOURCE,
  ADDRESS_SUGGESTION_CACHE,
  ADDRESS_SUGGESTION_DEBOUNCE_MS,
  ADDRESS_SUGGESTION_MIN_CHARS,
  ADDRESS_SUGGESTION_PERMISSIONS,
} from "@/constants";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { api } from "@/lib/api/client";
import { useCan } from "@/lib/auth";

import type { AddressGeoSource } from "@/constants";

const PATH = "/geo/address-suggestions";

const suggestionDto = z.object({ placeId: z.string(), description: z.string() });
const placeDto = z.object({
  formattedAddress: z.string().nullish(),
  lat: z.number(),
  lng: z.number(),
  provinceName: z.string().nullish(),
  wardName: z.string().nullish(),
});

export type AddressSuggestion = z.infer<typeof suggestionDto>;
export type AddressPlace = z.infer<typeof placeDto>;

/**
 * Toạ độ của gợi ý người dùng đã chọn — đủ ba trường hoặc không có (18 BR-13; BE `GeoPoint`, ck_*_geo). `null` = chưa
 * xác định vị trí: gõ tay, hoặc đã sửa chữ sau khi chọn.
 */
export interface AddressGeo {
  latitude: number;
  longitude: number;
  geoSource: typeof ADDRESS_GEO_SOURCE;
}

/** Toạ độ từ gợi ý Goong HOẶC ghim tay trên bản đồ (hợp đồng Goong 04/12: `PIN`). */
export interface AddressPoint {
  latitude: number;
  longitude: number;
  geoSource: AddressGeoSource;
}

export const addressSuggestionKeys = {
  all: ["address-suggestions"] as const,
  list: (q: string) => [...addressSuggestionKeys.all, "list", q] as const,
};

/** Tối đa 5 gợi ý; mọi lỗi = không có gợi ý (18 BR-13: không báo lỗi khi gõ địa chỉ). */
export async function fetchAddressSuggestions(
  q: string,
  signal?: AbortSignal,
): Promise<AddressSuggestion[]> {
  try {
    const { data } = await api.get<unknown>(PATH, { params: { q }, signal });
    const parsed = z.array(suggestionDto).safeParse(data);
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

/** Toạ độ của gợi ý đã chọn; `null` khi BE trả 204 / lỗi — người dùng gõ tay như trước. `placeId` có `/` nên đi query. */
export async function fetchAddressPlace(placeId: string): Promise<AddressPlace | null> {
  try {
    const { data } = await api.get<unknown>(`${PATH}/place`, { params: { placeId } });
    const parsed = placeDto.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const geoOfPlace = (place: AddressPlace): AddressGeo => ({
  latitude: place.lat,
  longitude: place.lng,
  geoSource: ADDRESS_GEO_SOURCE,
});

/** Chữ đem so khi khớp tên đơn vị hành chính: bỏ khoảng trắng đầu / cuối, NFC, chữ thường tiếng Việt. */
const comparable = (text: string) => text.trim().normalize("NFC").toLocaleLowerCase("vi");

/**
 * 18 BR-13: tên Goong trả về chỉ điền sẵn khi khớp ĐÚNG MỘT mục của danh mục (so nguyên tên, không bỏ tiền tố
 * "Tỉnh" / "Thành phố", không khớp gần đúng); không khớp hoặc khớp nhiều mục → `null`, người dùng tự chọn như trước.
 */
export function matchDivisionByName(
  name: string | null | undefined,
  options: readonly { value: string; label: string }[],
): string | null {
  if (!name || name.trim() === "") return null;
  const wanted = comparable(name);
  const found = options.filter((option) => comparable(option.label) === wanted);
  return found.length === 1 ? found[0].value : null;
}

/**
 * Gợi ý cho chữ đang gõ: chờ người dùng ngừng gõ 300 ms, từ 3 ký tự, chỉ khi có quyền `address-suggestions:READ`
 * (UI-only — Backend phải re-check: `@RequiresPermission` của `AddressSuggestionController`).
 *
 * `typing` = người dùng ĐANG gõ ô này (từ phím gõ gần nhất tới khi chọn một gợi ý). Không gõ thì không hỏi: địa chỉ đã lưu
 * hiện lúc mở màn, hay chữ vừa chọn từ gợi ý, không được tốn một lượt Goong (bảng có tới 200 dòng).
 */
export function useAddressSuggestions(text: string, typing: boolean) {
  const allowed = useCan(ADDRESS_SUGGESTION_PERMISSIONS.read);
  const q = useDebouncedValue(text.trim(), ADDRESS_SUGGESTION_DEBOUNCE_MS);
  const ready = allowed && typing && q.length >= ADDRESS_SUGGESTION_MIN_CHARS && q === text.trim();
  return useQuery({
    queryKey: addressSuggestionKeys.list(q),
    queryFn: ({ signal }) => fetchAddressSuggestions(q, signal),
    enabled: ready,
    ...ADDRESS_SUGGESTION_CACHE,
    retry: false,
  });
}
