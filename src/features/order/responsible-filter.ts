/**
 * Bộ lọc "Khách tôi phụ trách" (BE `responsibleToMe`, HOP-DONG-API-1 §C-Q, QUYET-DINH B4) dùng chung cho các danh sách
 * của đơn hàng. Quy ước liên màn (ô "Việc của bạn" mở các màn này bằng link): tham số URL trùng tên và giá trị với tham số
 * BE, gửi nguyên cho BE; `responsibleToMe` có trên URL thì thắng mặc định theo hồ sơ công việc.
 */

import { useWorkProfile } from "@/components/backoffice/work-profiles";

/**
 * Mặc định của bộ lọc theo hồ sơ công việc (§E5: hợp đồng mặc định bật cho hồ sơ `sales`). `undefined` khi quyền chưa tải
 * xong — màn chưa được gọi BE với mặc định sai.
 */
export function useSalesProfileDefault(): boolean | undefined {
  const { profile } = useWorkProfile();
  return profile === undefined ? undefined : profile === "sales";
}

export interface ResponsibleFilter {
  /** Giá trị đang áp: URL nếu có, không thì mặc định. */
  value: boolean;
  /** Đã biết giá trị (URL có, hoặc hồ sơ đã tải) — trước đó không gọi BE. */
  ready: boolean;
  /** Giá trị đặt lại khi "Bỏ bộ lọc": mặc định đang bật thì ghi rõ `false` lên URL, không thì xoá khỏi URL. */
  cleared: false | null;
}

/** Gộp giá trị trên URL (`null` = không có) với mặc định theo hồ sơ (`undefined` = chưa biết). */
export function resolveResponsibleFilter(
  fromUrl: boolean | null,
  profileDefault: boolean | undefined,
): ResponsibleFilter {
  return {
    value: fromUrl ?? profileDefault ?? false,
    ready: fromUrl !== null || profileDefault !== undefined,
    cleared: profileDefault ? false : null,
  };
}
