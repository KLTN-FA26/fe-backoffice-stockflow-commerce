/** Nhãn các màn tài chính (duyệt 05/12/2026) — Tổng quan tài chính, "Việc của bạn" của Kế toán, drill-down, hợp đồng, một khách. */

import type { FinanceAgingKey, FinanceInstallmentSet, FinancePeriodPreset } from "./finance-report";

/** Nhãn từng kỳ; "Tuỳ chọn" mở hai ô ngày. */
const PERIOD_LABELS: Record<FinancePeriodPreset, string> = {
  today: "Hôm nay",
  week: "Tuần này",
  month: "Tháng này",
  quarter: "Quý này",
  custom: "Tuỳ chọn",
};

/** Tên các tập đợt — dùng cho chip bộ lọc của danh sách drill-down. */
const SET_LABELS: Record<FinanceInstallmentSet, string> = {
  OPEN: "Phải thu còn lại",
  OVERDUE: "Quá hạn",
  DUE_SOON: "Đến hạn 7 ngày tới",
  OVERDUE_RECEIVABLE: "Công nợ quá hạn, không gồm đợt ký",
  /** The first of the five age groups; "Chưa đến hạn" is the status of one installment. */
  NOT_YET_DUE: "Trong hạn",
  OVERDUE_1_30: "Quá hạn 1–30 ngày",
  OVERDUE_31_60: "Quá hạn 31–60 ngày",
  OVERDUE_61_90: "Quá hạn 61–90 ngày",
  OVERDUE_OVER_90: "Quá hạn trên 90 ngày",
  DUE_30: "Dự kiến thu 30 ngày",
  DUE_OR_OVERDUE: "Đến hạn và quá hạn",
};

/** Năm nhóm tuổi nợ (khoá của `overview.aging`). */
const AGING_LABELS: Record<FinanceAgingKey | "signingOverdue", string> = {
  notYetDue: "Trong hạn",
  overdue1To30: "1–30 ngày",
  overdue31To60: "31–60 ngày",
  overdue61To90: "61–90 ngày",
  overdueOver90: "Trên 90 ngày",
  signingOverdue: "Đợt ký quá hạn",
};

export const FINANCE_REPORT_LABELS = {
  overviewTitle: "Tổng quan tài chính",
  period: {
    groupLabel: "Chọn kỳ",
    presets: PERIOD_LABELS,
    from: "Từ ngày",
    to: "Đến ngày",
    apply: "Áp dụng",
    invalid: "Ngày không hợp lệ.",
    reversed: "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.",
    tooLong: (max: number) => `Khoảng tối đa ${max} ngày.`,
  },
  /** Nhãn các khối đọc từ BE; lỗi tải KHÔNG bao giờ thành số 0. */
  loadError: "Không tải được số liệu.",
  retry: "Thử lại",
  noRows: "Không có dòng nào",
  noWork: "Không có việc cần xử lý",
  /** "Số lấy từ đâu" — nhãn của danh sách đứng sau một con số. */
  viewRows: (label: string) => `Xem các dòng của ${label}`,
  tiles: {
    open: "Phải thu còn lại",
    overdueReceivable: "Công nợ quá hạn",
    overdueReceivableExtra: "Không gồm đợt ký",
    received: "Đã thu trong kỳ",
    revenue: "Doanh thu theo HĐ điện tử",
    vehicleCost: "Chi thuê xe",
    groupLabel: "Các con số chính",
  },
  /** Bốn ô tiền của "Việc của bạn" (Kế toán). */
  home: {
    cellsLabel: "Tiền cần theo dõi",
    overdue: "Quá hạn",
    /** Phần của "Quá hạn" mà trang Công nợ phải thu không tính (15 §4.3), để hai số đọc ra ngay vì sao khác nhau. */
    overdueOnSigning: (amount: string) => `Trong đó đợt ký ${amount}`,
    dueSoon: "Đến hạn 7 ngày tới",
    unmatched: "Đã nhận, chưa khớp đợt",
    received: "Đã thu trong kỳ",
  },
  /** "Cần xử lý hôm nay" (Kế toán): từng việc một dòng, tách cột để so được với nhau. */
  urgent: {
    title: "Cần xử lý hôm nay",
    kinds: {
      bank: "Tiền về chưa gán đợt",
      installment: "Đợt quá hạn",
      invoice: "HĐ điện tử bị từ chối",
      schedule: "Lịch thanh toán chờ duyệt",
      creditRequest: "Đề nghị cấp hạn mức",
    },
    columns: {
      kind: "Việc",
      customer: "Khách hàng",
      detail: "Nội dung",
      amount: "Số tiền",
      time: "Thời gian",
    },
    invoiceNo: (code: string) => `Số ${code}`,
    creditTerm: (days: number) => `Kỳ hạn ${days} ngày`,
    late: (days: number) => `Trễ ${days} ngày`,
    receivedAt: (at: string) => `Nhận ${at}`,
    issueLate: "Quá hạn phát hành",
    issueBy: (day: string) => `Hạn phát hành ${day}`,
    waiting: (time: string) => `Chờ ${time}`,
    justSent: "Vừa gửi",
    /** Chân bảng: loại việc chưa hiện hết, loại việc không tải được. */
    shown: (kind: string, shown: number, total: number) => `${kind}: hiện ${shown} trên ${total}`,
    failed: (kind: string) => `${kind}: không tải được.`,
    seeAll: "Xem tất cả",
    of: (action: string, kind: string) => `${action}: ${kind}`,
  },
  receivedByDay: {
    title: "Đã thu theo ngày",
    unit: "Đơn vị: triệu đồng",
    barLabel: (day: string, amount: string) => `${day}: ${amount}`,
    empty: "Chưa thu khoản nào trong kỳ",
  },
  aging: { title: "Tuổi nợ theo số tiền", buckets: AGING_LABELS },
  topCustomers: {
    title: "Top khách theo dư nợ",
    limitPercent: (percent: number) => `${percent}% hạn mức`,
    empty: "Chưa có khách nào còn dư nợ",
  },
  einvoices: {
    /** Two rows are of the period and say so; the other three are how things stand now. */
    title: "Hoá đơn điện tử",
    issued: "Phát hành trong kỳ",
    late: "Phát hành trễ trong kỳ",
    stuck: "Đang gửi quá 30 phút",
    rejected: "Bị từ chối",
    signatureInvalid: "Lỗi chữ ký",
  },
  /** Khối Doanh số trên Tổng quan tài chính dùng chung kỳ. */
  sales: { title: "Doanh số" },
  /** Danh sách đợt đứng sau một con số. */
  installments: {
    pageTitle: "Đợt thanh toán theo con số tài chính",
    setFilter: "Nhóm đợt",
    sets: SET_LABELS,
    customerChip: "Khách hàng",
    contractChip: "Hợp đồng",
    /** The other columns are named as in "Đợt thanh toán" (`PAYMENT_LIST_LABELS.installmentColumns`). */
    deal: "Hợp đồng · đơn",
    openInList: "Mở trong Đợt thanh toán",
    totalPrefix: "Tổng:",
    totalCounts: (items: string, customers: string) => `${items} đợt · ${customers} khách`,
    daysOverdue: (days: number) => `Trễ ${days} ngày`,
    emptyTitle: "Không có đợt nào",
    emptyDescription: "Không có đợt nào thuộc tập này.",
    view: "Xem chi tiết đợt",
    rowActions: (name: string) => `Thao tác với ${name}`,
    notFoundTitle: "Không tải được danh sách đợt",
    notFoundDescription: "Danh sách không tồn tại hoặc đường dẫn không hợp lệ.",
    forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem báo cáo tài chính.",
    noReadDescription:
      "Bạn được mở trang nhưng chưa có quyền xem báo cáo tài chính. Liên hệ quản trị để được cấp.",
  },
  vehicleCosts: {
    pageTitle: "Chi thuê xe",
    columns: {
      trip: "Chuyến",
      dispatchedAt: "Bàn giao",
      vehicle: "Xe · tài xế",
      orders: "Đơn",
      price: "Giá thuê",
      result: "Kết quả",
      actions: "Thao tác",
    },
    results: {
      DELIVERED: "Đã giao",
      DELIVERY_FAILED: "Giao thất bại",
      IN_TRANSIT: "Đang giao",
    },
    unknownResult: "Chưa rõ",
    totalPrefix: "Tổng:",
    totalCounts: (trips: string) => `${trips} chuyến`,
    emptyTitle: "Không có chuyến nào",
    emptyDescription: "Không có chuyến nào đã bàn giao trong kỳ này.",
    noPrice: "Không có giá thuê",
    note: "Giá thuê chưa VAT. Tổng không gồm chuyến không có giá thuê.",
    notFoundTitle: "Không tải được danh sách chuyến",
    notFoundDescription: "Danh sách không tồn tại hoặc đường dẫn không hợp lệ.",
  },
  contracts: {
    pageTitle: "Thanh toán theo hợp đồng",
    navLabel: "Thanh toán theo hợp đồng",
    tiles: {
      value: "Giá trị HĐ đã ký",
      paid: "Đã thanh toán",
      owed: "Còn nợ",
      /** Owed and not overdue; "Chưa đến hạn" is the status of an installment (`status-map`), a different set. */
      notYetDue: "Chưa quá hạn",
      overdueBelow: (amount: string) => `Quá hạn ${amount}`,
    },
    barLabel: "Cơ cấu giá trị hợp đồng",
    segments: {
      paid: "Đã thanh toán",
      overdue: "Quá hạn",
      notYetDue: "Chưa quá hạn",
      reduced: "Đã giảm trừ (đóng, trả hàng, huỷ)",
    },
    tableTitle: "Theo từng hợp đồng",
    columns: {
      contract: "Hợp đồng",
      customer: "Khách hàng",
      signedOn: "Ngày ký",
      value: "Giá trị",
      paid: "Đã thanh toán",
      owed: "Còn nợ",
      overdue: "Quá hạn",
      progress: "Tiến độ",
      actions: "Thao tác",
    },
    progress: (percent: number) => `Đã thanh toán ${percent}%`,
    viewInstallments: "Xem các đợt còn nợ",
    openOrder: "Mở hợp đồng / đơn",
    rowActions: (number: string) => `Thao tác với ${number}`,
    total: (contracts: string) => `${contracts} hợp đồng ký trong kỳ`,
    emptyTitle: "Không có hợp đồng nào",
    emptyDescription: "Không có hợp đồng nào ký trong kỳ này.",
    notFoundTitle: "Không tải được thanh toán theo hợp đồng",
    notFoundDescription: "Trang không tồn tại hoặc đường dẫn không hợp lệ.",
    forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem báo cáo tài chính.",
    noReadDescription:
      "Bạn được mở trang nhưng chưa có quyền xem báo cáo tài chính. Liên hệ quản trị để được cấp.",
  },
  /** Công nợ một khách. */
  customer: {
    taxCode: "MST",
    creditLimit: "Hạn mức",
    noCreditLimit: "Chưa cấp hạn mức",
    exposure: "Dư nợ tính hạn mức",
    exposureOfLimit: (percent: number) => `${percent}% hạn mức`,
    debtBarLabel: "Cơ cấu dư nợ",
    overdue: "Quá hạn",
    dueSoon: "Đến hạn 7 ngày tới",
    agingTitle: "Tuổi nợ của khách",
    installmentsTitle: "Đợt chưa thu",
    receiptsTitle: "Tiền đã thu",
    receiptsColumns: {
      receipt: "Phiếu thu",
      receivedOn: "Ngày nhận",
      amount: "Số tiền",
      sepay: "Mã SePay · mã tham chiếu",
      bank: "Ngân hàng",
    },
    manualReceipt: "Lập tay",
    openTransaction: "Mở giao dịch",
    noDebt: "Khách không còn nợ sau giao hàng",
    noInstallments: "Không có đợt chưa thu",
    noReceipts: "Chưa có phiếu thu",
    seeAllInstallments: (total: number) => `Xem tất cả ${total} đợt`,
    seeAllReceipts: (total: number) => `Xem tất cả ${total} phiếu thu`,
    owing: "Xem các đợt còn nợ",
    figures: "Hạn mức và dư nợ",
    openCustomer: "Mở trang khách",
    invoices: "Hoá đơn của khách",
    moreActions: "Thao tác khác với công nợ của khách",
    notFoundTitle: "Không tải được công nợ của khách",
    notFoundDescription: "Khách không tồn tại hoặc đường dẫn không hợp lệ.",
    forbiddenDescription: "Tài khoản của bạn chưa được cấp quyền xem công nợ.",
    noReadDescription:
      "Bạn được mở trang nhưng chưa có quyền xem công nợ. Liên hệ quản trị để được cấp.",
  },
} as const;
