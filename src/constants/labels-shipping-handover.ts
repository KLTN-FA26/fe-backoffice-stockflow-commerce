/**
 * Nhãn của bộ chứng từ bàn giao, hộp thoại tick xác nhận bàn giao, "Gỡ lô khỏi xe", "Thử quét" trên chuyến, biên bản PDF /
 * Excel, vòng đời + dải "Việc tiếp theo" của chuyến (SPEC 04/12/2026 §6.2; docs 09 §4.2 bước 8, BR-37, BR-40). Câu ngắn,
 * không giải thích thêm — chữ in nghiêng trong SPEC lấy nguyên văn.
 *
 * File này được mobile chép nguyên (cùng chuỗi): không import gì ngoài `constants`.
 */

export const SHIPPING_HANDOVER_LABELS = {
  /* ── Bộ chứng từ bàn giao ─────────────────────────────────────── */
  printPack: "In bộ chứng từ bàn giao",
  printingPack: "Đang tạo…",
  /** Xe đã bàn giao: xem lại / tải lại bản sao bộ chứng từ (nút chính mở tab mới, mục ▾ tải về). */
  viewPack: "Xem / tải bộ chứng từ",
  downloadPackCopy: "Tải PDF",
  /** Tải về (thay vì mở tab mới): cùng một lần in bộ chứng từ. */
  downloadPack: "Tải PDF bộ chứng từ",
  packFileName: (loadCode: string) =>
    `bo-chung-tu-ban-giao-${loadCode.replace(/[^\w.-]+/g, "_")}.pdf`,
  printed: (time: string, name: string) => `Đã in ${time} · ${name}`,
  printedNoName: (time: string) => `Đã in ${time}`,
  outdated: "Chuyến đã đổi — in lại",
  missing: {
    /** BR-23 (XR-2): chuyến chưa phân xe & tài xế (BE 409 LOAD_NOT_ASSIGNED). */
    notAssigned: "Chưa phân xe & tài xế",
    /** Hợp đồng P2: tài xế đã phân không còn hợp lệ (BE 409 LOAD_DRIVER_NOT_ELIGIBLE). */
    driverNotEligible: "Tài xế không còn hợp lệ — đổi tài xế",
    reprint: (count: number) => `Còn ${count} thùng cần in lại nhãn`,
    reprintUnknown: "Còn thùng cần in lại nhãn",
  },
  /** Dòng chặn bàn giao dưới nút (chung hộp với `handoverMissing.title`). */
  blockers: {
    documents: "Chưa in bộ chứng từ",
    documentsOutdated: "Chuyến đã đổi — in lại",
  },
  /** Chứng từ lẻ. */
  issueVoucher: "Phiếu xuất kho",
  downloadIssueVoucher: "Tải PDF phiếu xuất kho",
  issueVoucherFileName: (loadCode: string, orderNumber: string) =>
    `phieu-xuat-kho-${loadCode}-${orderNumber}.pdf`.replace(/[^\w.-]+/g, "_"),
  /* ── Hộp thoại tick ───────────────────────────────────────────── */
  confirm: "Xác nhận bàn giao",
  note: "Ghi chú",
  documentLabel: {
    ISSUE_VOUCHER: (refCode: string) => `Phiếu xuất kho ${refCode}`.trim(),
    MANIFEST: () => "Biên bản bàn giao",
    DELIVERY_NOTE: (refCode: string) => `Biên bản giao nhận ${refCode}`.trim(),
    LOADING_SHEET: () => "Phiếu xếp hàng",
  },
  /** `kind` lạ (BE thêm loại chứng từ) → tên chung. */
  documentFallback: (refCode: string) => `Chứng từ ${refCode}`.trim(),
  documentsAria: "Chứng từ đã in",
  staleDialog: "Chuyến đã đổi sau lần in. In lại bộ chứng từ.",
  /* ── Gỡ lô khỏi xe ────────────────────────────────────────────── */
  removeShipment: "Gỡ lô khỏi xe",
  removeTitle: (code: string) => `Gỡ lô ${code} khỏi xe?`,
  removeConfirm: "Gỡ lô",
  removeMustGoComplete: "Đơn không giao một phần — gỡ cả các lô này",
  removeAlso: "Gỡ cùng",
  /* ── Thử quét trên chuyến (không ghi gì) ──────────────────────── */
  scanPreview: {
    title: "Thử quét",
    placeholder: "Quét hoặc nhập mã",
    submit: "Thử",
    label: (code: string, order: string | null) =>
      order ? `Nhãn ${code} · đơn ${order} · xe này` : `Nhãn ${code} · xe này`,
    oldLabel: (scanned: number | null, current: number | null) =>
      scanned != null && current != null ? `Nhãn cũ v${scanned} · mới nhất v${current}` : "Nhãn cũ",
    otherVehicle: (loadCode: string | null) =>
      loadCode ? `Thùng của xe khác (${loadCode})` : "Thùng của xe khác",
    lpn: "Đây là LPN",
    unknown: "Không nhận ra mã",
  },
  /* ── Biên bản PDF / Excel ─────────────────────────────────────── */
  manifest: {
    viewPdf: "Xem PDF",
    pdfMoreActions: "Tuỳ chọn khác với PDF",
    downloadPdf: "Tải PDF",
    exportExcel: "Xuất Excel",
    pdfFileName: (loadCode: string) =>
      `bien-ban-ban-giao-${loadCode.replace(/[^\w.-]+/g, "_")}.pdf`,
    xlsxFileName: (loadCode: string) =>
      `bien-ban-ban-giao-${loadCode.replace(/[^\w.-]+/g, "_")}.xlsx`,
    hint: "Biên bản bàn giao của riêng xe này — xem hoặc tải PDF để in, hoặc xuất Excel.",
    hintDispatched: "Chuyến đã bàn giao — bản biên bản của xe này.",
    cancelled: "CHUYẾN ĐÃ HUỶ",
  },
  /* ── Vòng đời chuyến ──────────────────────────────────────────── */
  lifecycle: {
    label: "Vòng đời chuyến",
    steps: [
      "Lên kế hoạch",
      "Phân xe & tài xế",
      "In bộ chứng từ",
      "Bàn giao",
      "Đang giao",
      "Kết quả giao",
      "Về kho",
    ],
  },
  /* ── Dải "Việc tiếp theo" của chuyến ─────────────────────────── */
  nextStep: {
    title: "Việc tiếp theo",
    actors: {
      coordinator: "Nhân viên điều phối",
      warehouse: "Nhân viên kho",
      manager: "Quản lý kho",
      driver: "Tài xế",
    },
    planned: { text: "Phân xe & tài xế của kho", button: "Phân xe & tài xế" },
    missing: (parts: readonly string[]) => parts.join(", "),
    assign: "Phân xe & tài xế",
    reassign: "Đổi xe / tài xế",
    reprintLabels: "In lại nhãn",
    printPack: { text: "In bộ chứng từ bàn giao", button: "In bộ chứng từ" },
    reprintPack: { text: "Chuyến đã đổi — in lại", button: "In bộ chứng từ" },
    confirm: { text: "Tick đủ chứng từ đã in", button: "Xác nhận bàn giao" },
    // Mốc hành trình do tài xế bấm trên app (BR-51, BR-55); Quản lý kho nhập thay khi cần (GT-16)
    departed: { text: "Bấm “Rời kho” trên app", button: "Nhập thay mốc" },
    returned: { text: "Bấm “Về kho” trên app", button: "Nhập thay mốc" },
    outcome: { text: "Ghi kết quả giao từng lô", button: "Ghi kết quả giao" },
    waiting: "Đang chờ",
  },
  /* ── Xe của kế hoạch: ảnh nhỏ sơ đồ ──────────────────────────── */
  thumbnail: {
    open: "Xem phiếu xếp hàng",
    pieces: "Số thùng",
    utilization: "% lấp đầy",
    weight: "Khối lượng",
    alt: "Sơ đồ xếp xe",
  },
  /* ── Nút split của chuyến ─────────────────────────────────────── */
  moreActions: "Thao tác khác với chuyến",
  /* ── Đơn đã bàn giao: dòng ở trang đơn dùng ORDER_LOADING_STARTED_NOTICE ──── */
} as const;

/** Mã lỗi BE mới của bộ chứng từ + gỡ lô (SPEC §4.3, §4.3a, §6.4). */
export const SHIPPING_HANDOVER_ERROR_MESSAGES = {
  LOAD_PLATE_MISSING: "Thiếu biển số.",
  LOAD_WAYBILL_MISSING: "Thiếu mã vận đơn.",
  LOAD_DRIVER_MISSING: "Thiếu tên tài xế.",
  LOAD_DOCUMENTS_NOT_PRINTED: "Chưa in bộ chứng từ bàn giao.",
  LOAD_DOCUMENTS_OUTDATED: "Chuyến đã đổi sau lần in. In lại bộ chứng từ.",
  LOAD_DOCUMENTS_NOT_CONFIRMED: "Chưa tick đủ chứng từ.",
  LABEL_REPRINT_NEEDED: "Còn thùng cần in lại nhãn.",
  LOAD_REMOVAL_SPLITS_SHIPMENT: "Lô này có thùng trên xe khác của kế hoạch — không gỡ riêng được.",
  LOAD_PLAN_RELAYOUT_INCOMPLETE: "Sơ đồ tính lại không xếp đủ thùng còn lại — chưa gỡ được.",
  /** Gỡ hết lô của xe: BE 400 VALIDATION_FAILED, câu riêng ở hộp thoại. */
  removeAll: "Dùng Bỏ phân xe hoặc Bỏ xe khỏi kế hoạch.",
} as const;

export const SHIPPING_HANDOVER_TOAST_MESSAGES = {
  packPrinted: "Đã in bộ chứng từ bàn giao",
  shipmentRemoved: "Đã gỡ lô khỏi xe",
} as const;
