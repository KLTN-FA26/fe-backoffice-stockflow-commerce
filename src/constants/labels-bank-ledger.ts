/** Nhãn màn Sổ dòng tiền (duyệt 05/12/2026): tài khoản, bốn ô tiền, bảng từng giao dịch, bốn ô đối chiếu, nhập số dư đầu kỳ. */

import { BANK_TRANSACTION_LABELS } from "./bank-transaction";

import type { BankLedgerDirection, BankLedgerMatch } from "./bank-ledger";

/** Nhãn chiều giao dịch. */
const DIRECTION_LABELS: Record<BankLedgerDirection, string> = {
  IN: "Tiền vào",
  OUT: "Tiền ra",
};

const OUT = BANK_TRANSACTION_LABELS.direction.outStatus;

/**
 * Where a transaction stands, in the words of "Giao dịch ngân hàng" (`status-map` payment for money in, `outStatus` for
 * money out): the same record is on both screens, one tab apart.
 */
const MATCH_LABELS: Record<BankLedgerMatch, string> = {
  MATCHED: "Đã lập phiếu thu",
  UNMATCHED: "Chờ xử lý",
  REFUND_MATCHED: OUT.APPLIED,
  IGNORED: OUT.IGNORED,
};

export const BANK_LEDGER_LABELS = {
  navLabel: "Sổ dòng tiền",
  pageTitle: "Sổ dòng tiền",
  notFoundTitle: "Không tìm thấy sổ dòng tiền",
  notFoundDescription: "Đường dẫn không hợp lệ.",
  forbiddenDescription: "Bạn không có quyền xem sổ dòng tiền.",
  noReadDescription: "Tài khoản của bạn chưa được cấp quyền đọc sổ dòng tiền.",
  loadError: "Không tải được sổ dòng tiền.",
  retry: "Thử lại",
  account: {
    title: "Tài khoản nhận tiền",
    notConfigured: "Chưa cấu hình tài khoản ngân hàng của công ty.",
    numberPrefix: "Số tài khoản",
  },
  actions: {
    export: "Xuất Excel",
    exporting: "Đang xuất…",
    exportFailed: "Chưa xuất được file Excel. Vui lòng thử lại.",
    enterOpening: "Nhập số dư đầu kỳ",
  },
  tiles: {
    groupLabel: "Số dư và tiền vào ra trong kỳ",
    opening: "Số dư đầu kỳ",
    in: "Tiền vào",
    out: "Tiền ra",
    closing: "Số dư cuối kỳ",
    notEntered: "Chưa nhập",
    notComputed: "Chưa tính được",
  },
  table: {
    title: "Từng giao dịch",
    directionGroup: "Lọc theo chiều giao dịch",
    allDirections: "Tất cả",
    directions: DIRECTION_LABELS,
    matches: MATCH_LABELS,
    /** Money out waits for a refund record, not for a receipt. */
    outUnmatched: OUT.NEEDS_REVIEW,
    unknownMatch: OUT.UNKNOWN,
    columns: {
      time: "Thời điểm",
      providerId: "Mã SePay",
      content: "Nội dung chuyển khoản",
      bank: "Ngân hàng · mã tham chiếu",
      party: "Khách · chứng từ",
      in: "Vào",
      out: "Ra",
      balance: "Số dư",
      match: "Trạng thái",
    },
    matchFilterLabel: "trạng thái",
    matchFilterSearch: "Tìm trạng thái…",
    matchFilterEmpty: "Không có lựa chọn nào",
    chipDirection: "Chiều",
    chipMatch: "Trạng thái",
    empty: "Không có giao dịch trong kỳ này",
    emptyFiltered: "Không có giao dịch nào khớp bộ lọc",
    clearFilters: "Bỏ bộ lọc",
    rowActions: (transaction: string) => `Thao tác với giao dịch ${transaction}`,
    viewDetail: "Xem chi tiết",
    ignore: "Bỏ qua",
    refundOpen: "Mở trang Hoàn tiền",
    order: "Đơn",
    receipt: "Phiếu thu",
    refund: "Hoàn tiền",
  },
  ignoreDialog: {
    title: "Bỏ qua giao dịch tiền ra này?",
    description:
      "Không có hoàn tiền nào khớp mã tham chiếu và số tiền. Bỏ qua thì không cần khớp nữa.",
    confirm: "Bỏ qua",
    reasonLabel: "Lý do bỏ qua",
  },
  checks: {
    groupLabel: "Đối chiếu",
    balanceMoves: "Cuối − đầu = vào − ra",
    sepayBalance: "Số dư cuối = SePay",
    inByMatch: "Vào = lập phiếu + chờ xử lý + bỏ qua",
    manualReceipts: "Phiếu thu tay chưa có CK",
    ok: "Khớp",
    differs: (difference: string) => `Lệch ${difference}`,
    cannotJudge: "Chưa đối chiếu được",
    manualCount: (count: string) => `${count} phiếu`,
    noOpeningReason: "Chưa nhập số dư đầu kỳ nên chưa tính được.",
    noSepayReason: "SePay chưa gửi số dư sau giao dịch cuối kỳ để so.",
    noOpeningNorSepayReason: "Chưa có số dư cuối kỳ hoặc số dư SePay để so.",
  },
  panel: {
    close: "Đóng",
    openingTitle: "Số dư đầu kỳ",
    closingTitle: "Số dư cuối kỳ",
    openingNotEntered:
      "Chưa nhập số dư đầu kỳ. Nhập số dư theo sao kê ngân hàng để sổ tính được số dư từng dòng.",
    source: "Nguồn",
    sourceEntered: (day: string) => `Kế toán nhập cho ngày ${day}`,
    sourceDerived: (day: string) =>
      `Số dư Kế toán nhập cho ngày ${day}, cộng các giao dịch ngân hàng từ ngày đó đến đầu kỳ`,
    enteredBy: "Người nhập",
    enteredAt: "Nhập lúc",
    note: "Ghi chú",
    sepayCompare: "So với SePay",
    sepayNone: "SePay chưa gửi số dư sau giao dịch trước kỳ",
    sepayMatches: (amount: string) => `Khớp số dư SePay (${amount})`,
    sepayDiffers: (sepay: string, difference: string) =>
      `Lệch: SePay báo ${sepay}, chênh ${difference}`,
    closingSepayNone: "SePay chưa gửi số dư sau giao dịch cuối kỳ",
    openingPlus: "Số dư đầu kỳ",
    plusIn: "Cộng tiền vào",
    minusOut: "Trừ tiền ra",
    equalsClosing: "Số dư cuối kỳ",
    editOpening: "Sửa số dư đầu kỳ",
  },
  calc: {
    balanceMovesTitle: "Cuối − đầu = vào − ra",
    closingMinusOpening: "Số dư cuối − số dư đầu",
    inMinusOut: "Tiền vào − tiền ra",
    sepayTitle: "Số dư cuối = SePay",
    ledgerClosing: "Số dư cuối kỳ của sổ",
    sepayBalance: "Số dư SePay sau giao dịch cuối kỳ",
    difference: "Chênh lệch",
    missing: "Chưa có",
    differingRows: "Các dòng sổ và SePay báo số dư khác nhau",
    noDifferingRows: "Không có dòng nào lệch số dư.",
    sepayBalanceColumn: "Số dư SePay",
    ledgerBalanceColumn: "Số dư của sổ",
    inByMatchTitle: "Vào = lập phiếu + chờ xử lý + bỏ qua",
    inTotal: "Tiền vào",
    matchedPart: MATCH_LABELS.MATCHED,
    unmatchedPart: MATCH_LABELS.UNMATCHED,
    ignoredPart: MATCH_LABELS.IGNORED,
    sumOfParts: "Cộng ba phần",
    viewRows: (label: string) => `Xem các dòng ${label}`,
    manualTitle: "Phiếu thu tay chưa có chuyển khoản",
    manualTotal: (count: string) => `Tổng ${count} phiếu`,
    manualEmpty: "Không có phiếu thu tay nào trong kỳ.",
    manualColumns: {
      receipt: "Phiếu thu",
      receivedOn: "Ngày nhận",
      customer: "Khách hàng",
      amount: "Số tiền",
      note: "Ghi chú",
      recordedBy: "Người lập",
    },
  },
  opening: {
    title: "Nhập số dư đầu kỳ",
    description: "Số dư tài khoản ngân hàng vào đầu ngày, theo sao kê của ngân hàng.",
    day: "Ngày",
    dayHint: "Số dư lúc bắt đầu ngày này (00:00).",
    balance: "Số dư đầu ngày",
    note: "Ghi chú",
    notePlaceholder: "Ví dụ: sao kê ngày 01/12",
    submit: "Lưu số dư",
    existing: "Ngày này đã có số dư. Lưu sẽ thay bằng số mới.",
    dayRequired: "Chọn ngày.",
    dayFuture: "Ngày không được sau hôm nay.",
    balanceRequired: "Nhập số dư.",
    noteTooLong: (max: number) => `Tối đa ${max} ký tự.`,
    staleReloaded:
      "Người khác vừa nhập số dư của ngày này. Đã tải lại số liệu mới, kiểm tra lại rồi bấm Lưu số dư.",
    notConfigured: "Chưa cấu hình tài khoản ngân hàng của công ty.",
    saveFailed: "Chưa lưu được số dư. Vui lòng thử lại.",
  },
} as const;
