/**
 * Chất liệu BE nạp sẵn (V20270420000100 và bìa của hộp), hình `PrintMaterialResponse` — cho test dùng `mockApi`. Mã
 * `kraft-white` có ở cả túi lẫn hộp: mã chỉ riêng trong một hình dạng, còn `id` thì riêng tất cả.
 */
const material = (n: number, code: string, shape: string, name: string, tone: string) => ({
  id: shape === "BOX" ? `m-box-${code}` : `m-${code}`,
  code,
  shape,
  name,
  tone,
  customerNote: null,
  sortOrder: n * 10,
  status: "ACTIVE",
  version: 0,
  templateCount: 0,
  typeCodes: [],
});

export const PRINT_MATERIALS = [
  material(1, "paper-white", "CUP", "Giấy trắng", "WHITE"),
  material(2, "kraft", "CUP", "Giấy kraft", "DARK"),
  material(3, "pet-clear", "CUP", "Nhựa PET trong", "OTHER"),
  material(4, "pp", "CUP", "Nhựa PP", "OTHER"),
  material(5, "kraft-brown", "BAG", "Kraft nâu", "DARK"),
  material(6, "kraft-white", "BAG", "Kraft trắng", "WHITE"),
  material(7, "kraft-white", "BOX", "Bìa kraft trắng", "WHITE"),
];
