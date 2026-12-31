/**
 * Chữ của bản xem 2D / 3D thiết kế khách gửi (docs 12 §4.4 bước 13, §4.10 bước 32; 01 §4.8): trang duyệt thiết kế, lượt duyệt
 * và chi tiết SKU khách.
 */
export const DESIGN_ARTWORK_LABELS = {
  tabs: { model: "3D", sheets: "2D", picture: "Ảnh khách gửi" },
  tabList: "Cách xem thiết kế",
  pictureAlt: (name: string) => `Ảnh xem trước ${name}`,
  noPicture: "Chưa có ảnh xem trước.",
  loading: "Đang dựng bản xem 2D / 3D…",
  modelLoading: "Đang tải mô hình 3D…",
  canvas: "Thiết kế của khách trên model 3D. Kéo để xoay, cuộn để phóng to.",
  /** docs 12 §4.4 bước 13: 3D chỉ để xem vị trí và bố cục, không phải màu in thật. */
  modelNote:
    "Bản 3D chỉ để xem vị trí và bố cục, không phải màu in thật. Kéo để xoay, cuộn để phóng to.",
  sheetsNote:
    "Đường xám: thân sản phẩm. Đường đỏ: vùng in. Nền là màu vật liệu; màu in thật có thể khác.",
  sheetLabel: (name: string) => `Thiết kế trải phẳng của ${name}`,
  sheetCaption: (name: string, size: string) => `${name}: vùng in ${size}`,
  fanCaption: (name: string, size: string) => `${name}: vùng in trong khung ${size} (hình quạt)`,
  turn: {
    "BODY-front": "Trước",
    "BODY-back": "Sau",
    FRONT: "Trước",
    BACK: "Sau",
    LEFT: "Trái",
    RIGHT: "Phải",
    TOP: "Nắp",
    BOTTOM: "Đáy",
    "BOX-LEFT": "Trái",
    "BOX-RIGHT": "Phải",
  },
  partFailed: (name: string) =>
    `Không đặt được hình lên ${name} của model 3D. Xem mặt này ở tab 2D.`,
  /** Vì sao không có bản xem 2D / 3D — kèm ảnh khách gửi. */
  unavailable: {
    noFile: "Bản này chưa có file mô tả thiết kế nên chưa xem được 2D / 3D.",
    outdated:
      "File khách gửi đã cũ: thiết kế, cấu hình in hoặc quy tắc in đã đổi sau khi gửi. Không dựng 2D / 3D từ file này; cần trả lại để khách gửi lại.",
    notFrozen:
      "Bản này duyệt trước khi hệ thống lưu kèm khuôn in, nên không dựng được 2D / 3D đúng như lúc duyệt.",
    mismatch: "Khổ của file không khớp khuôn in của quy cách nên không dựng được 2D / 3D.",
    unreadable: "Không đọc được file mô tả thiết kế nên không dựng được 2D / 3D.",
    unsupported: "Khuôn in của quy cách này chưa có số đo để dựng 2D / 3D.",
    loadFailed: "Không tải được dữ liệu để dựng 2D / 3D.",
  },
  noModel: "Quy cách này chưa có model 3D. Xem bản 2D ở tab bên cạnh.",
  modelFailed: "Không tải được model 3D của quy cách. Bản 2D vẫn xem được ở tab bên cạnh.",
  noWebGl:
    "Trình duyệt không dựng được 3D (máy tắt tăng tốc phần cứng, hoặc phần dựng hình đã bị ngắt). Bản 2D vẫn xem được ở tab bên cạnh.",
  retry: "Thử lại",
  /** Trang chi tiết SKU khách (docs 01 §4.8). */
  sku: {
    files: "File thiết kế",
    filesFailed: "Chưa tải được file thiết kế.",
    notMine: "Bản 2D / 3D và file thiết kế chỉ mở cho người phụ trách khách này.",
  },
  enlarge: "Xem lớn",
  open: "Xem 2D / 3D",
  dialogDescription: "Thiết kế khách gửi, chỉ để xem.",
  counter: (index: number, count: number) => `Bản ${index} / ${count}`,
  previous: "Bản trước",
  next: "Bản sau",
} as const;
