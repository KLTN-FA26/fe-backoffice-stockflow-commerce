/**
 * Nhãn của phiếu xếp hàng in được (SCRUM-287 PR F6, quyết định LP-10: trang in HTML dựng từ API bố cục). WF4-PDF-PRINT-1118 bổ sung file PDF do BE sinh
 * (nút "Tải PDF"); trang in giữ nguyên.
 * Nội dung theo báo cáo PDF EasyCargo của dự án gốc (`easycargo-pdf.ts`): đầu phiếu, bảng kê hàng, ảnh từng bước, ô ký.
 */

export const LOAD_PLAN_PRINT_LABELS = {
  documentTitle: "Phiếu xếp hàng",
  printButton: "In phiếu xếp hàng",
  /** WF4-PDF-PRINT-1118: file PDF phiếu xếp hàng do BE sinh (docs 09 §4.2 bước 5), tải về từng xe; trang in giữ nguyên. */
  /** Mở PDF ở tab mới (nút chính); "Tải PDF" lưu file về máy. */
  pdfView: "Xem PDF phiếu xếp hàng",
  pdfButton: "Tải PDF phiếu xếp hàng",
  pdfBusy: "Đang tạo PDF…",
  pdfFallbackName: "phieu-xep-hang.pdf",
  printHint:
    "In bằng hộp thoại của trình duyệt (Ctrl+P / ⌘P): chọn khổ A4, có thể lưu thành PDF từ đó.",
  back: "Quay lại kế hoạch",
  badSeq: "Số thứ tự xe không hợp lệ.",
  vehicleNotFound: "Kế hoạch này không có xe này.",
  retry: "Thử lại",
  capturing: (done: number, total: number) => `Đang dựng ảnh 3D… ${done}/${total}`,
  capturingHint: "Phiếu chỉ hiện khi đủ ảnh để bản in không thiếu hình.",
  captureFailed: "Không dựng được ảnh 3D (trình duyệt không bật WebGL?).",
  printWithoutImages: "Xem phiếu không có ảnh",
  header: {
    plan: "Kế hoạch",
    vehicleLabel: "Xe",
    vehicle: (seq: number, code: string) => `Xe #${seq} · ${code}`,
    innerDims: "Lòng xe (D×R×C)",
    payload: "Tải trọng tối đa",
    volumeFill: "Lấp đầy thể tích",
    weightFill: "Lấp đầy khối lượng",
    parcels: "Số thùng",
    printedAt: "Ngày in",
    /** Docs 09 §4.2 bước 6 (XR-2): phân xe & tài xế của kho thay đặt xe thuê ngoài. */
    booking: "Phân xe",
    plate: "Biển số",
    driver: "Tài xế",
    /** Kho xuất của kế hoạch. */
    warehouse: "Kho xuất",
    /** Chỉ khi chuyến của xe ở trạng thái PLANNED (chưa phân xe). */
    notBooked: "Chưa phân xe",
    booked: "Đã phân xe",
    noLoad: "Chưa có chuyến (kế hoạch chưa chốt)",
    bookingLoading: "Đang tải thông tin phân xe…",
    bookingError: "Không tải được thông tin phân xe",
    bookingNoPermission: "Cần quyền xem lô giao để hiện thông tin phân xe",
    bookingCancelled: "Chuyến đã huỷ",
    /** BR-24: mã chuyến (thay mã vận đơn). */
    dispatchLoad: "Mã chuyến",
  },
  overview: {
    title: "Tổng quan xếp hàng",
    left: "Bên trái",
    right: "Bên phải",
    contents: "Bảng kê hàng",
    legend: "Ký hiệu",
    item: "Mặt hàng",
    pieces: "Số thùng",
    size: "Kích thước (cm)",
    weight: "Khối lượng (kg)",
    volume: "Thể tích (m³)",
    total: "Tổng",
  },
  steps: {
    title: "Trình tự xếp hàng",
    intro:
      "Xếp lần lượt từng bước, từ sát vách đầu xe ra phía cửa. Ảnh thể hiện xe sau khi xếp xong bước đó.",
    step: (n: number, total: number) => `Bước ${n}/${total}`,
    summary: (count: number, name: string) => `${count} thùng · ${name}`,
    position: "Vị trí D/R/C (cm)",
    block: "Khối D×R×C (cm)",
    imageAlt: (n: number) => `Ảnh 3D sau bước ${n}`,
    overviewAlt: (side: string) => `Ảnh 3D tổng quan, ${side}`,
  },
  parcel: {
    title: "Danh sách thùng",
    step: "Bước",
    label: "Mã thùng (LPN)",
    item: "Mặt hàng",
    order: "Đơn hàng",
    size: "Kích thước (cm)",
    weight: "Khối lượng (kg)",
    kit: "Bộ",
    orientation: "Hướng đặt",
    kitPart: (no: number, count: number) => `Bộ ${no}/${count}`,
    kitOther: "Thuộc bộ",
    asIs: "Giữ nguyên",
    /** Cạnh nào của kiện (D/R/C) nằm dọc xe, ngang xe và hướng lên khi đặt. */
    rotated: (alongTruck: string, acrossTruck: string, up: string) =>
      `Xoay: ${alongTruck} dọc xe, ${acrossTruck} ngang xe, ${up} đứng`,
    total: "Tổng",
    axisLetters: { L: "D", W: "R", H: "C" },
  },
  unplaced: {
    title: "Thùng chưa lên xe này",
    left: (count: number) =>
      `${count} thùng chưa xếp được lên xe nào của kế hoạch và không có trên phiếu này.`,
    acknowledged: "Đã xác nhận để lại; các thùng này quay về khu chờ xuất.",
    notAcknowledged: "Chưa xác nhận để lại: kế hoạch chưa thể chốt.",
    item: "Mặt hàng",
    quantity: "Số lượng",
    reason: "Lý do",
  },
  signatures: {
    note: "ký, ghi rõ họ tên",
    warehouse: "Thủ kho / người xếp hàng",
    driver: "Tài xế",
    checker: "Người kiểm hàng",
  },
  footer: (code: string, seq: number) => `${code} · Xe #${seq}`,
  /** Tiền tố số trang ở lề cuối trang in ("Trang 2/9"; số do trình duyệt đếm). */
  pageWord: "Trang",
} as const;
