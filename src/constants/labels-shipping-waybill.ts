/**
 * Nhãn của mã vận đơn theo chuyến, đặt xe qua API hãng, cảnh báo / chặn bàn giao và danh mục hãng
 * (docs 09 §4.1, §4.2 bước 6–8, §4.4, BR-18, BR-23–25, BR-29; docs 17 BR-28 / BR-29; BE `LoadWaybillController`,
 * `WaybillImportController`, `CarrierController`, `DispatchController`).
 */

import { SHIPPING_LIMITS } from "./numbers";

export const SHIPPING_WAYBILL_LABELS = {
  /* ── Thẻ mã vận đơn trên chuyến ─────────────────────────────────── */
  card: {
    title: "Mã vận đơn",
    number: "Mã vận đơn của hãng",
    missing: "Chưa có mã vận đơn — bắt buộc phải có trước khi ký bàn giao.",
    missingHint:
      "Nhập tay ở đây khi hãng đã cấp mã, hoặc nhập hàng loạt từ file. Mã vận đơn không trùng giữa các chuyến của cùng một hãng.",
    notBooked: "Đặt xe với hãng trước, rồi mới nhập được mã vận đơn.",
    record: "Nhập mã vận đơn",
    edit: "Sửa mã vận đơn",
    correct: "Sửa mã vận đơn (sau khi rời kho)",
    importLink: "Nhập từ file",
    history: "Lịch sử mã vận đơn",
    historyEmpty: "Chưa có thay đổi nào.",
    historyLoadFailed: "Không tải được lịch sử mã vận đơn.",
    historyWhen: "Thời điểm",
    historyOld: "Mã cũ",
    historyNew: "Mã mới",
    historySource: "Nguồn",
    historyWho: "Người đổi",
    historyReason: "Lý do",
    historyRemoved: "đã xoá cùng đặt xe",
    historyCarrier: "Hãng báo (webhook cũ)",
    source: {
      MANUAL: "Nhập tay",
      FILE: "Nhập từ file",
      // Chỉ còn ở lịch sử cũ (BE #569 bỏ tích hợp hãng, giữ hằng lịch sử)
      WEBHOOK: "Hãng báo (lịch sử cũ)",
      API: "API đặt xe (lịch sử cũ)",
      UNKNOWN: "Không rõ",
    },
  },
  dialog: {
    title: "Nhập mã vận đơn",
    correctionTitle: "Sửa mã vận đơn sau khi rời kho",
    description:
      "Mã vận đơn do hãng cấp cho chuyến này. Biển số, tài xế nhập kèm nếu đã biết; để trống thì giữ nguyên.",
    correctionDescription:
      "Chuyến đã rời kho: chỉ đổi được mã vận đơn (biển số và tài xế đã nằm trên biên bản hai bên ký), bắt buộc nêu lý do, mọi lần sửa được lưu lịch sử.",
    waybillNo: "Mã vận đơn",
    waybillNoHint: `1–${SHIPPING_LIMITS.waybillNoMax} ký tự, không có khoảng trắng.`,
    reason: "Lý do sửa",
    submit: "Lưu mã vận đơn",
    correctionSubmit: "Lưu thay đổi",
  },
  /* ── Nhập hàng loạt từ file (BE WaybillImportController) ─────────── */
  import: {
    title: "Nhập mã vận đơn từ file",
    description:
      "Điền mã vận đơn (kèm biển số, tài xế nếu có) cho nhiều chuyến một lần theo file mẫu của hệ thống. Hệ thống kiểm từng dòng trước; chỉ các dòng hợp lệ được áp dụng.",
    back: "Danh sách chuyến xe",
    template: "Tải file mẫu",
    templateFileName: "waybill-import-template.csv",
    templateFailed: "Không tải được file mẫu — thử lại sau.",
    warehouseLabel: "Kho nhập mã vận đơn",
    warehousePlaceholder: "Chọn kho",
    warehouseRequired: "Chọn kho trước, rồi chọn file — chỉ các chuyến của kho này được nhập.",
    fileLabel: "Chọn file (CSV hoặc Excel .xlsx theo file mẫu)",
    fileHint: `File CSV hoặc Excel (.xlsx), tối đa ${SHIPPING_LIMITS.waybillImportMaxRows} dòng dữ liệu, dung lượng không quá 1 MB. Cột theo thứ tự: mã chuyến, mã vận đơn, biển số, tên tài xế, điện thoại tài xế; hệ thống đọc sheet đầu tiên, dòng đầu là tiêu đề.`,
    fileTooLarge: "File quá lớn (tối đa 1 MB).",
    fileWrongType: "Chỉ nhận file CSV hoặc Excel (.xlsx) theo file mẫu.",
    preview: "Xem trước",
    previewing: "Đang kiểm file…",
    previewTitle: "Kết quả kiểm file",
    summary: (total: number, ok: number, bad: number) => `${total} dòng: ${ok} hợp lệ, ${bad} lỗi`,
    line: "Dòng",
    loadCode: "Mã chuyến",
    waybillNo: "Mã vận đơn",
    plate: "Biển số",
    driver: "Tài xế",
    outcomeHeader: "Kết quả",
    overwriteHeader: "Ghi đè",
    overwriteConfirm: "Ghi đè",
    overwriteHint:
      "Chuyến đã có mã vận đơn khác: tick “Ghi đè” ở các dòng bạn xác nhận thay mã cũ, dòng không tick sẽ không được áp dụng.",
    outcome: {
      NEW: "Mới",
      OVERWRITE: "Sẽ ghi đè mã cũ",
      SAME: "Không đổi",
      ERROR: "Lỗi",
      UNKNOWN: "Không rõ",
    },
    problem: {
      MISSING_FIELDS: "Thiếu mã chuyến hoặc mã vận đơn.",
      INVALID_WAYBILL: "Mã vận đơn không hợp lệ (1–64 ký tự, không khoảng trắng).",
      INVALID_VEHICLE_DETAILS: "Biển số hoặc thông tin tài xế không hợp lệ.",
      LOAD_NOT_FOUND: "Không có chuyến nào mang mã này.",
      LOAD_OUT_OF_SCOPE: "Chuyến không thuộc kho đã chọn (hoặc kho bạn không phụ trách).",
      LOAD_REPEATED: "Mã chuyến này đã có ở dòng khác trong file.",
      LOAD_NOT_BOOKED: "Chuyến chưa ghi nhận đặt xe (chưa có hãng).",
      LOAD_CANCELLED: "Chuyến đã huỷ.",
      LOAD_LEFT: "Chuyến đã rời kho — sửa mã trên màn chuyến (quản lý kho, kèm lý do).",
      // Chỉ còn ở lần nhập cũ (BE #569 bỏ đặt xe qua API hãng)
      WAYBILL_FROM_CARRIER_API: "Lần nhập cũ: hãng từng đặt xe qua API, mã vận đơn do hãng cấp.",
      DUPLICATE_IN_FILE: "Mã vận đơn này đã có ở dòng khác trong file.",
      DUPLICATE_IN_CARRIER: "Mã vận đơn này đã dùng cho chuyến khác của cùng hãng",
      OVERWRITE_NOT_CONFIRMED: "Chuyến đã có mã khác — chưa được xác nhận ghi đè.",
      UNKNOWN: "Dòng không áp dụng được.",
    },
    heldBy: "chuyến",
    apply: "Nhập các dòng hợp lệ",
    applying: "Đang nhập…",
    resultTitle: "Đã nhập file",
    resultSummary: (applied: number, rejected: number) =>
      `${applied} dòng đã áp dụng, ${rejected} dòng không áp dụng`,
    resultHint:
      "File đã được lưu làm file vận đơn của các chuyến được áp dụng. Dòng lỗi giữ lại ở bảng dưới kèm lý do — sửa file rồi nhập lại.",
    another: "Nhập file khác",
    noApplicable: "Không có dòng nào áp dụng được — sửa file rồi chọn lại.",
    noPermission: "Bạn chưa được cấp quyền nhập mã vận đơn từ file.",
  },
  /* ── Cảnh báo khi bắt đầu xếp + chặn khi ký (09 §4.2 bước 7–8, BR-04, BR-18) ── */
  warnings: {
    title: "Có đơn trên xe cần lưu ý trước khi bàn giao",
    description:
      "Vẫn xếp hàng được. Đơn còn đợt thanh toán trước khi giao chưa thu hoặc chưa tới cửa sổ giao chỉ là cảnh báo — vẫn ký bàn giao được. Đơn đang tạm giữ hoặc đã huỷ thì ký bàn giao sẽ bị từ chối cả xe cho tới khi xử lý — hoặc dỡ kiện của đơn đó (huỷ có kiểm soát xe này).",
  },
  blocked: {
    title: "Cả xe bị từ chối bàn giao — có đơn chưa được phép đi",
    description:
      "Bàn giao là tất cả hoặc không. Xử lý từng đơn dưới đây rồi ký lại, hoặc dỡ kiện của đơn đó bằng huỷ có kiểm soát xe này.",
    order: "Đơn",
    reason: "Lý do",
    unpaid: (amount: string) =>
      `Còn ${amount} đợt thanh toán trước khi giao chưa thu — không chặn bàn giao, vẫn bàn giao được; Kế toán thu sau.`,
    unpaidBatch: (amount: string, seq: number) =>
      `Còn ${amount} đợt thanh toán trước khi giao chưa thu (đợt giao ${seq}) — không chặn bàn giao, vẫn bàn giao được; Kế toán thu sau.`,
    windowNotOpen: (date: string) =>
      `Chưa tới ngày bắt đầu cửa sổ giao (từ ${date}) — không chặn bàn giao, vẫn bàn giao được.`,
    windowNotOpenBatch: (date: string, seq: number) =>
      `Đợt giao ${seq} chưa tới ngày bắt đầu cửa sổ giao (từ ${date}) — không chặn bàn giao, vẫn bàn giao được.`,
    onHold:
      "Đơn đang tạm giữ hoặc không ở trạng thái cho bàn giao — mở đơn xem lý do; Sale gỡ treo.",
    cancelled: "Đơn đã huỷ.",
    other: "Đơn không được phép bàn giao lúc này.",
    batch: "đợt giao",
    /** Đường dẫn tới màn xử lý lý do (chỉ hiện khi người dùng có quyền vào màn đó). */
    linkCollectPayment: "Mở đợt thanh toán của đơn",
    linkMoveWindow: "Mở lịch giao của đơn",
  },
  missingWaybill: {
    title: "Chuyến chưa có mã vận đơn",
    description: "Cần mã vận đơn của hãng trước khi hai bên ký bàn giao.",
    enter: "Nhập mã vận đơn",
  },
  /* ── Danh mục hãng vận chuyển ────────────────────────────────────── */
  carriers: {
    title: "Hãng vận chuyển",
    subtitle:
      "Danh mục hãng để chọn khi ghi nhận đặt xe. Hãng ngừng dùng không nhận chuyến mới; đặt xe và nhận mã vận đơn, mốc hành trình, kết quả giao với hãng đều làm ngoài hệ thống.",
    searchPlaceholder: "Tìm theo mã hoặc tên hãng",
    searchScope: "Mã, tên hãng",
    statusFilter: "Trạng thái",
    all: "Tất cả",
    clearFilters: "Xoá bộ lọc",
    listCaption: "hãng",
    refetching: "Đang tải lại danh mục hãng",
    create: "Thêm hãng",
    edit: "Sửa",
    editAria: (code: string) => `Sửa hãng ${code}`,
    empty: {
      noDataTitle: "Chưa có hãng vận chuyển",
      noDataDescription: "Thêm hãng đầu tiên để ghi nhận đặt xe cho các chuyến.",
      noDataDescriptionReadOnly: "Quản lý kho sẽ thêm hãng vận chuyển vào danh mục.",
      noResultsDescription: "Không có hãng nào khớp từ khoá hoặc bộ lọc hiện tại.",
    },
    column: {
      code: "Mã hãng",
      name: "Tên hãng",
      contact: "Liên hệ",
      status: "Trạng thái",
      actions: "Thao tác",
    },
    status: { ACTIVE: "Đang dùng", INACTIVE: "Ngừng dùng", UNKNOWN: "Không rõ" },
    form: {
      createTitle: "Thêm hãng vận chuyển",
      editTitle: "Sửa hãng vận chuyển",
      description: "Hãng ngừng dùng không nhận chuyến mới; chuyến đã đặt vẫn giữ nguyên.",
      code: "Mã hãng",
      codeHint: `${SHIPPING_LIMITS.carrierCodeMin}–${SHIPPING_LIMITS.carrierCodeMax} ký tự: chữ, số, “-” hoặc “_”; chữ thường được đổi thành chữ hoa.`,
      name: "Tên hãng",
      contactName: "Người liên hệ",
      contactPhone: "Điện thoại liên hệ",
      status: "Trạng thái",
      create: "Thêm hãng",
      save: "Lưu thay đổi",
      stale: "Hãng vừa được cập nhật ở nơi khác — đã tải lại danh mục, kiểm tra rồi lưu lại.",
    },
  },
} as const;

export const SHIPPING_WAYBILL_TOAST_MESSAGES = {
  waybillRecorded: "Đã lưu mã vận đơn",
  waybillCorrected: "Đã sửa mã vận đơn",
  waybillImported: "Đã nhập mã vận đơn từ file",
  carrierCreated: "Đã thêm hãng vận chuyển",
  carrierUpdated: "Đã lưu hãng vận chuyển",
} as const;

/**
 * Lỗi từng ô do BE trả (`fieldErrors`) → câu tiếng Việt theo tên ô; câu gốc của BE là tiếng Anh nên không hiện.
 * Khoá là tên ô của `CarrierRequest` (BE #569: mã, tên, liên hệ, điện thoại, trạng thái).
 */
export const CARRIER_FIELD_ERROR_MESSAGES = {
  code: "Mã hãng không hợp lệ",
  name: "Tên hãng không hợp lệ",
  contactName: "Người liên hệ không hợp lệ",
  contactPhone: "Điện thoại liên hệ không hợp lệ",
  status: "Trạng thái không hợp lệ",
} as const;
