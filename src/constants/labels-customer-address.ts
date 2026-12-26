/**
 * Hộp thêm / sửa địa chỉ giao trong sổ địa chỉ của khách, mở từ form yêu cầu xin giá (VC-7) và từ hộp đổi địa chỉ giao của đơn
 * / hợp đồng (17 §4.7). Ô số nhà có gợi ý Goong và bản đồ có ghim (18 BR-13).
 */
export const CUSTOMER_ADDRESS_DIALOG_LABELS = {
  /** The button that opens the dialog for a new address. */
  add: "Thêm địa chỉ mới",
  title: "Thêm địa chỉ giao",
  /** Mở từ "Ghim ngay": sửa đúng địa chỉ đó trong sổ (PUT), thường để đặt ghim. */
  editTitle: "Sửa địa chỉ giao",
  description: "Lưu vào sổ địa chỉ của khách",
  recipient: "Người nhận",
  phone: "Số điện thoại",
  line1: "Số nhà, tên đường",
  line1Placeholder: "Gõ địa chỉ để có gợi ý…",
  line2: "Toà nhà, ghi chú",
  province: "Tỉnh / thành",
  provincePlaceholder: "Chọn tỉnh / thành",
  provinceSearch: "Gõ tên tỉnh / thành…",
  ward: "Phường / xã",
  wardPlaceholder: "Chọn phường / xã",
  wardSearch: "Gõ tên phường / xã…",
  wardNeedsProvince: "Chọn tỉnh / thành trước",
  loading: "Đang tải danh sách…",
  empty: "Không có mục khớp.",
  failed: "Không tải được danh sách.",
  retry: "Thử lại",
  submit: "Lưu và chọn",
  created: "Đã thêm địa chỉ vào sổ của khách.",
  updated: "Đã lưu địa chỉ.",
  errors: {
    recipient: "Nhập tên người nhận",
    line1: "Nhập số nhà, tên đường",
    province: "Chọn tỉnh / thành",
    ward: "Chọn phường / xã",
    /** 18 BR-13: the pin lies outside the bounds the BE accepts (Vietnam). */
    outside: "Ghim ngoài Việt Nam",
    tooLong: (max: number) => `Tối đa ${max} ký tự`,
  },
} as const;
