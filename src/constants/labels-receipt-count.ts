/**
 * Lập phiếu nhập theo Đơn sản xuất + kiểm đếm theo thùng (docs 03 §4.1 bước 1–5, SCRUM-566) — chữ hiển thị và câu
 * lỗi form.
 */

import { PRODUCTION_RECEIPT_LIMITS } from "./numbers";

export const RECEIPT_COUNT_LABELS = {
  create: {
    button: "Lập phiếu nhận",
    title: "Lập phiếu nhận theo đơn sản xuất",
    productionOrder: "Đơn sản xuất",
    productionOrderPlaceholder: "Chọn đơn sản xuất",
    productionOrderSearch: "Tìm theo mã đơn sản xuất",
    productionOrderEmpty: "Không có đơn sản xuất nào đang nhận được hàng",
    loading: "Đang tải danh sách đơn sản xuất…",
    loadError: "Không tải được danh sách đơn sản xuất — bấm để thử lại",
    /** Dòng phụ trong danh sách: xưởng · SKU · thùng còn nhận · ngày xong dự kiến (hoặc ngày cần hàng). */
    optionSub: (parts: {
      workshop: string | null | undefined;
      skus: readonly string[];
      remaining: number;
      ordered: number;
      expected: string | null | undefined;
      needBy: string | null | undefined;
    }) =>
      [
        parts.workshop,
        parts.skus.length > 3
          ? `${parts.skus.slice(0, 3).join(", ")} +${parts.skus.length - 3}`
          : parts.skus.join(", "),
        `còn ${parts.remaining}/${parts.ordered} thùng`,
        parts.expected
          ? `xong dự kiến ${parts.expected}`
          : parts.needBy
            ? `cần hàng ${parts.needBy}`
            : null,
      ]
        .filter(Boolean)
        .join(" · "),
    retry: "Thử lại",
    /** Khối tóm tắt Đơn sản xuất vừa chọn — đủ để biết sẽ nhận gì trước khi lập phiếu. */
    summary: {
      title: "Hàng sẽ nhận",
      workshop: "Xưởng",
      expected: "Xong dự kiến",
      needBy: "Cần hàng trước",
      remaining: "Còn nhận",
      remainingValue: (cartons: number, ordered: number, units: string) =>
        `${cartons}/${ordered} thùng · ${units} cái`,
      caption: "Dòng của đơn sản xuất: số thùng đặt, đã nhận, chờ đếm và còn nhận",
      sku: "SKU",
      ordered: "Thùng đặt",
      received: "Đã nhận",
      awaiting: "Chờ đếm",
      open: "Còn nhận",
      perCarton: "SL/thùng",
      openUnits: "SL còn nhận",
      done: "Đã nhận đủ",
    },
    // Không bắt buộc: bước bắt buộc chỉ là chọn đúng Đơn sản xuất (docs 03 §4.1 bước 1)
    deliveryNote: "Số phiếu giao",
    note: "Ghi chú",
    submit: "Lập phiếu",
  },
  // Lập phiếu và đếm phiếu tự lập cần đọc Đơn sản xuất (`production-orders:READ`); phiếu bàn giao thì không
  noProductionRead: "Chưa có quyền xem đơn sản xuất",
  /** Phiếu mở bằng bàn giao của Điều phối sản xuất (BE `GoodsReceiptResponse.handover`). */
  handover: {
    title: "Bàn giao",
    /** Người bàn giao và lúc bàn giao, trên dải thông số của phiếu. */
    by: "Bàn giao",
    cartons: "Thùng bàn giao",
    sku: "SKU",
    handedOver: "Bàn giao",
    counted: "Đã đếm",
    short: "Thiếu",
    total: (cartons: string) => `${cartons} thùng`,
    /** Đã đếm / đã bàn giao ở cột Số thùng của danh sách. */
    countedOf: (counted: number, handedOver: number) => `${counted}/${handedOver}`,
    confirmShort: (counted: number, handedOver: number) =>
      `Đã đếm ${counted}/${handedOver} thùng bàn giao, thiếu ${handedOver - counted} thùng.`,
  },
  workshop: "Xưởng",
  count: {
    title: "Kiểm đếm theo thùng",
    caption: "Kiểm đếm theo dòng đơn sản xuất",
    headers: {
      sku: "SKU",
      production: "Đã nhận / đặt",
      handover: "Bàn giao",
      location: "Khu nhận",
      cartons: "Thùng phiếu này",
      result: "Đối chiếu",
    },
    /** Số thùng đã nhận / đặt của dòng Đơn sản xuất — có đơn vị (S12-4). */
    receivedOfOrdered: (received: number, ordered: number) => `${received}/${ordered} thùng`,
    /** Dòng phụ dưới số đã nhận: còn bao nhiêu thùng (kho đếm theo thùng, không cần số cái). */
    openCartons: (open: number) => `còn ${open} thùng`,
    /** Thùng đã đếm trong phiếu này của dòng: "Đã đếm 10/10 thùng". */
    countedOfOpen: (counted: number, open: number) => `Đã đếm ${counted}/${open} thùng`,
    // Một khu nhận cho cả phiếu (sửa riêng từng dòng khi cần)
    allLocation: "Khu nhận cho cả phiếu",
    allLocationPlaceholder: "Chọn khu cho mọi dòng",
    allLocationMixed: "Mỗi dòng một khu",
    lot: (code: string) => `Lô ${code}`,
    // Nhãn nằm bên phải ô số (cùng hàng với ô Khu nhận), không đặt trên ô làm lệch hàng
    newCartons: "thùng mới",
    /** Thùng đã dán nhãn của dòng; `dropped` = thùng vừa gạch, bị bỏ khi lưu. */
    cartonCount: (kept: number, dropped: number) =>
      dropped > 0 ? `${kept} thùng, bỏ ${dropped}` : `${kept} thùng`,
    viewCartons: "Xem thùng",
    viewCartonsAria: (sku: string) => `Xem thùng của ${sku}`,
    newCartonsAria: (sku: string) => `Số thùng mới của ${sku}`,
    locationAria: (sku: string) => `Khu nhận của ${sku}`,
    locationPlaceholder: "Chọn khu",
    noReceivingArea: "Kho chưa có khu nhận hàng",
    noLocationRead: "Chưa có quyền xem vị trí kho",
    areasLoadError: "Không tải được khu nhận hàng",
    removeCarton: (lpn: string) => `Bỏ thùng ${lpn}`,
    restoreCarton: (lpn: string) => `Giữ lại thùng ${lpn}`,
    voidHint: "Thùng gạch ngang bị bỏ khi lưu",
    save: "Lưu kiểm đếm",
    discard: "Bỏ thay đổi",
    dirtyBlocksConfirm: "Chưa lưu kiểm đếm",
    loadError: "Không tải được dòng của đơn sản xuất",
    retry: "Thử lại",
    result: {
      full: "Đủ",
      short: "Thiếu",
      over: "Thừa",
      none: "Chưa đếm",
      done: "Đã nhận đủ",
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
  exceedsOpen: (max: number) => `Chỉ còn nhận ${max} thùng`,
  exceedsHandover: (max: number) => `Chỉ bàn giao ${max} thùng`,
  lineHadCartons: "Giữ ít nhất một thùng, hoặc huỷ phiếu",
  nothingCounted: "Đếm ít nhất một thùng",
  tooManyLines: `Tối đa ${PRODUCTION_RECEIPT_LIMITS.linesMax} dòng mỗi phiếu`,
} as const;
