/**
 * Lập phiếu nhập theo Đơn sản xuất + kiểm đếm theo thùng (docs 03 §4.1 bước 1–5, SCRUM-566) — chữ hiển thị và câu
 * lỗi form.
 */

import { PRODUCTION_RECEIPT_LIMITS } from "./numbers";

export const RECEIPT_COUNT_LABELS = {
  create: {
    button: "Lập phiếu nhập",
    title: "Lập phiếu nhập theo đơn sản xuất",
    description:
      "Chọn đơn sản xuất ghi trên phiếu giao của đơn vị sản xuất. Phiếu mở ở trạng thái nháp, kiểm đếm theo thùng ở bước sau.",
    productionOrder: "Đơn sản xuất",
    productionOrderPlaceholder: "Chọn đơn sản xuất",
    productionOrderSearch: "Tìm theo mã đơn sản xuất",
    productionOrderEmpty: "Không có đơn sản xuất nào đang nhận được hàng",
    loading: "Đang tải danh sách đơn sản xuất…",
    loadError: "Không tải được danh sách đơn sản xuất — bấm để thử lại",
    /** Dòng phụ trong danh sách: đơn vị sản xuất · SKU · thùng còn nhận · ngày giao dự kiến (hoặc ngày cần hàng). */
    optionSub: (parts: {
      producer: string | null | undefined;
      skus: readonly string[];
      remaining: number;
      ordered: number;
      expected: string | null | undefined;
      needBy: string | null | undefined;
    }) =>
      [
        parts.producer,
        parts.skus.length > 3
          ? `${parts.skus.slice(0, 3).join(", ")} +${parts.skus.length - 3}`
          : parts.skus.join(", "),
        `còn ${parts.remaining}/${parts.ordered} thùng`,
        parts.expected
          ? `giao dự kiến ${parts.expected}`
          : parts.needBy
            ? `cần hàng ${parts.needBy}`
            : null,
      ]
        .filter(Boolean)
        .join(" · "),
    retry: "Thử lại",
    /** Khối tóm tắt Đơn sản xuất vừa chọn — đủ để biết sẽ nhận gì trước khi lập phiếu. */
    summary: {
      title: "Hàng sẽ nhận theo đơn này",
      producer: "Đơn vị giao (sản xuất)",
      producerMissing: "Đơn chưa ghi đơn vị sản xuất",
      // BE chỉ trả đơn vị sản xuất cho người có `production-dispatch:READ` (QUYET-DINH B6, F4)
      producerHidden: "Ẩn với quyền của bạn — xem trên phiếu giao",
      expected: "Giao dự kiến",
      needBy: "Cần hàng trước",
      remaining: "Còn nhận",
      remainingValue: (cartons: number, ordered: number, units: string) =>
        `${cartons}/${ordered} thùng · ${units} sp`,
      caption: "Dòng của đơn sản xuất: số thùng đặt, đã nhận và còn nhận",
      sku: "SKU",
      ordered: "Thùng đặt",
      received: "Đã nhận",
      open: "Còn nhận",
      perCarton: "SL/thùng",
      openUnits: "SL còn nhận",
      done: "Đã nhận đủ",
      hint: "Kiểm đếm theo thùng ở bước sau; số nhận vượt số còn lại sẽ bị chặn.",
    },
    // Không bắt buộc: bước bắt buộc chỉ là chọn đúng Đơn sản xuất (docs 03 §4.1 bước 1); phiếu giao là giấy của đơn
    // vị sản xuất gửi kèm hàng (glossary "Delivery note") — ghi lại để đối chiếu khi số thùng lệch
    deliveryNote: "Số phiếu giao (không bắt buộc)",
    deliveryNotePlaceholder: "Số in trên phiếu giao, vd PXK-PRD-…",
    deliveryNoteHint: (producer: string | null | undefined) =>
      `Số trên phiếu giao ${producer ?? "đơn vị sản xuất"} gửi kèm hàng — ghi để đối chiếu khi số thùng lệch.`,
    note: "Ghi chú",
    submit: "Lập phiếu",
  },
  // BE chỉ cấp `production-orders:READ` cho quản lý kho trở lên — thiếu quyền thì không chọn / đọc được Đơn sản xuất
  noProductionRead:
    "Tài khoản chưa được xem đơn sản xuất nên chưa chọn được đơn và lấy dòng cần đếm — liên hệ quản trị để được cấp quyền.",
  count: {
    title: "Kiểm đếm theo thùng",
    description:
      "Chọn khu nhận và liệt kê các thùng đúng số cái chuẩn của từng dòng. Thùng lệch số chuẩn hoặc lỗi thì trả lại đơn vị sản xuất.",
    caption: "Kiểm đếm theo dòng đơn sản xuất",
    headers: {
      sku: "SKU",
      production: "Đã nhận / đặt",
      location: "Khu nhận",
      cartons: "Thùng phiếu này",
      result: "Đối chiếu",
    },
    /** Số thùng đã nhận / đặt của dòng Đơn sản xuất — có đơn vị (S12-4). */
    receivedOfOrdered: (received: number, ordered: number) => `${received}/${ordered} thùng`,
    /** Dòng phụ dưới số đã nhận: còn bao nhiêu thùng, mỗi thùng bao nhiêu cái (số cái đã định dạng). */
    openAndPerCarton: (open: number, units: string) => `còn ${open} · ${units} cái/thùng`,
    /** Thùng đã đếm trong phiếu này của dòng: "Đã đếm 10/10 thùng". */
    countedOfOpen: (counted: number, open: number) => `Đã đếm ${counted}/${open} thùng`,
    // Một khu nhận cho cả phiếu (sửa riêng từng dòng khi cần)
    allLocation: "Khu nhận cho cả phiếu",
    allLocationPlaceholder: "Chọn khu cho mọi dòng",
    allLocationMixed: "Mỗi dòng một khu",
    allLocationHint: "Áp cho mọi dòng; sửa riêng từng dòng ở cột Khu nhận.",
    lot: (code: string) => `Lô ${code} (tự gán)`,
    cartonsAndUnits: (cartons: number, units: number) => `${cartons} thùng · ${units} cái`,
    unitsOnly: (units: number) => `${units} cái`,
    // Nhãn nằm bên phải ô số (cùng hàng với ô Khu nhận), không đặt trên ô làm lệch hàng
    newCartons: "thùng mới",
    existingCartons: (count: number) => `Đã có ${count} thùng — nhập số thêm`,
    newCartonsAria: (sku: string) => `Số thùng mới của ${sku}`,
    locationAria: (sku: string) => `Khu nhận của ${sku}`,
    locationPlaceholder: "Chọn khu",
    noReceivingArea: "Kho chưa có khu nhận hàng (RECEIVING)",
    noLocationRead:
      "Tài khoản chưa được xem vị trí kho nên chưa chọn được khu nhận hàng — liên hệ quản trị để được cấp quyền.",
    areasLoadError: "Không tải được danh sách khu nhận hàng của kho",
    removeCarton: (lpn: string) => `Bỏ thùng ${lpn}`,
    restoreCarton: (lpn: string) => `Giữ lại thùng ${lpn}`,
    voidHint: "Thùng gạch ngang sẽ bị bỏ khỏi phiếu khi lưu.",
    save: "Lưu kiểm đếm",
    discard: "Bỏ thay đổi",
    dirtyBlocksConfirm: "Còn thay đổi kiểm đếm chưa lưu — lưu trước khi xác nhận",
    loadError: "Không tải được dòng của đơn sản xuất",
    retry: "Thử lại",
    result: {
      full: "Đủ",
      short: "Thiếu",
      over: "Thừa",
      none: "Chưa đếm",
    },
  },
} as const;

/** Lỗi validate form lập phiếu / kiểm đếm — hiện inline dưới ô. */
export const RECEIPT_COUNT_FIELD_MESSAGES = {
  productionOrderRequired: "Chọn đơn sản xuất",
  deliveryNoteTooLong: `Tối đa ${PRODUCTION_RECEIPT_LIMITS.deliveryNoteMax} ký tự`,
  noteTooLong: `Tối đa ${PRODUCTION_RECEIPT_LIMITS.noteMax} ký tự`,
  locationRequired: "Chọn khu nhận hàng",
  cartonsInvalid: "Số thùng phải là số nguyên ≥ 0",
  exceedsOpen: (max: number) =>
    `Vượt số thùng còn nhận được (${max}) — trả thùng thừa lại đơn vị sản xuất`,
  lineHadCartons:
    "Dòng đã có thùng dán nhãn không bỏ được — giữ ít nhất một thùng, hoặc huỷ phiếu để đếm lại",
  nothingCounted: "Đếm ít nhất một thùng trước khi lưu",
  tooManyLines: `Tối đa ${PRODUCTION_RECEIPT_LIMITS.linesMax} dòng mỗi phiếu`,
} as const;
