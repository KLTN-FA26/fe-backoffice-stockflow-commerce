/**
 * Màn tài chính — schema tại biên API (BE `/reports/finance/**` theo hợp đồng `API.md` của BE-1, quyền `reporting-finance`;
 * `/reports/receivables`, `/bank-transactions`, `/einvoices`, `/payment-receipts` là danh sách có sẵn của module khác, ở đây
 * chỉ đọc đúng các trường màn cần). Số tiền là JSON number (BE `BigDecimal`, đồng nguyên); ngày `YYYY-MM-DD` giờ Việt Nam;
 * Jackson bỏ trường null nên trường tuỳ chọn là `.nullish()`. Trạng thái / kết quả đọc như chuỗi mở: giá trị BE thêm sau
 * không làm hỏng cả trang.
 */

import { z } from "zod";

import { bePageSchema } from "@/lib/api/page-schema";
import { isoDate } from "@/lib/validation/primitives";

const money = z.number();
const count = z.number().int().nonnegative();

/** Một con số tiền kèm số dòng và số khách tạo nên nó. */
const amountItemsCustomers = z.object({ amount: money, items: count, customers: count });

export const financeOverviewDto = z.object({
  asOf: isoDate,
  from: isoDate,
  to: isoDate,
  currency: z.string(),
  /** Mọi đợt / khoản phí còn nợ đã quá hạn, kể cả đợt khi ký — tính đến hôm nay. */
  overdue: amountItemsCustomers,
  /** Đến hạn từ hôm nay tới hôm nay + `days`, cộng đợt trước giao đã tới mốc mà còn nợ (chặn bàn giao). */
  dueSoon: amountItemsCustomers.extend({ days: count }),
  /** "Phải thu còn lại": mọi đợt / khoản phí chưa PAID / CANCELLED, số còn nợ. */
  open: amountItemsCustomers,
  /** "Công nợ quá hạn (không gồm khi ký)" = tổng quá hạn của báo cáo công nợ phải thu (15 §4.7). */
  overdueReceivable: amountItemsCustomers,
  aging: z.object({
    notYetDue: money,
    overdue1To30: money,
    overdue31To60: money,
    overdue61To90: money,
    overdueOver90: money,
  }),
  /** Giao dịch ngân hàng RECEIVED + NEEDS_REVIEW (mọi thời điểm, lúc này). */
  unmatched: z.object({ amount: money, count }),
  /** Phiếu thu RECORDED có ngày nhận trong kỳ. */
  received: z.object({ amount: money, count }),
  /** Mọi ngày của kỳ, kể cả ngày 0 đồng. */
  receivedByDay: z.array(z.object({ date: isoDate, amount: money, count })),
  /** Hoá đơn ISSUED có ngày lập trong kỳ, tiền trước thuế (điều chỉnh có dấu; REPLACED không tính). */
  revenue: z.object({ amountExcludingTax: money, count }),
  einvoices: z.object({
    issued: count,
    stuck: count,
    stuckSince: z.string().nullish(),
    rejected: count,
    issuedLate: count,
    signatureInvalid: count,
  }),
  /** Chuyến đã bàn giao (`dispatchedAt`) trong kỳ: tổng giá thuê đã thoả thuận, chưa VAT. */
  vehicleCost: z.object({ amount: money, trips: count }),
  /** Dự kiến thu 30 ngày: điều kiện của `dueSoon` trên `days` (30) ngày; dòng là `set=DUE_30`. BE cũ không gửi. */
  dueNext30: amountItemsCustomers.extend({ days: count }).nullish(),
  /** Quá hạn hoặc đến hạn 7 ngày, mỗi đợt một lần: "x đến hạn (y quá hạn)" = `items` (`overdue.items`); `set=DUE_OR_OVERDUE`. */
  dueOrOverdue: amountItemsCustomers.nullish(),
  /**
   * DSO = `open.amount` × `periodDays` / `raised.amount` (đợt và khoản phí tạo trong kỳ). `days` null khi kỳ không tạo nợ
   * hoặc kỳ không kết thúc hôm nay (`open` là số hôm nay, 15 BR-20).
   */
  dso: z
    .object({
      days: z.number().nullish(),
      raised: z.object({ amount: money, count }),
      periodDays: count,
    })
    .nullish(),
});

/** Dòng của `GET /reports/finance/installments`. */
export const financeInstallmentRowDto = z.object({
  id: z.string(),
  customerId: z.string(),
  customerName: z.string().nullish(),
  contractId: z.string().nullish(),
  contractNumber: z.string().nullish(),
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
  name: z.string(),
  milestone: z.string(),
  status: z.string(),
  amount: money,
  outstanding: money,
  dueDate: z.string().nullish(),
  daysOverdue: z.number().int().nullish(),
  blocksHandover: z.boolean().nullish(),
});

const installmentTotals = z.object({ amount: money, items: count, customers: count });
export const financeInstallmentsDto = z
  .object({ rows: bePageSchema(financeInstallmentRowDto), totals: installmentTotals })
  .transform(({ rows, totals }) => ({ ...rows, totals }));

/** Dòng của `GET /reports/finance/vehicle-costs`. */
export const vehicleCostRowDto = z.object({
  loadId: z.string(),
  code: z.string(),
  dispatchedAt: z.string(),
  vehiclePlate: z.string().nullish(),
  driverName: z.string().nullish(),
  driverPhone: z.string().nullish(),
  price: money,
  result: z.string(),
  orders: z.array(
    z.object({
      orderId: z.string(),
      orderNumber: z.string().nullish(),
      customerId: z.string().nullish(),
      customerName: z.string().nullish(),
    }),
  ),
});
export const vehicleCostsDto = z
  .object({
    rows: bePageSchema(vehicleCostRowDto),
    totals: z.object({ amount: money, trips: count }),
  })
  .transform(({ rows, totals }) => ({ ...rows, totals }));

/** Dòng của `GET /reports/finance/contracts`. */
export const contractPaymentRowDto = z.object({
  contractId: z.string(),
  contractNumber: z.string(),
  orderId: z.string().nullish(),
  orderNumber: z.string().nullish(),
  customerId: z.string(),
  customerName: z.string().nullish(),
  signedOn: isoDate,
  status: z.string(),
  currency: z.string().nullish(),
  value: money,
  paid: money,
  owed: money,
  /** Phần của `owed` đã quá hạn. */
  overdue: money,
  /** `owed − overdue`. */
  notYetDue: money,
  /** `value − paid − owed`: phần đóng / trả hàng / huỷ. */
  reduced: money,
});
export const contractPaymentsDto = z
  .object({
    rows: bePageSchema(contractPaymentRowDto),
    totals: z.object({
      contracts: count,
      value: money,
      paid: money,
      owed: money,
      overdue: money,
      notYetDue: money,
      reduced: money,
    }),
  })
  .transform(({ rows, totals }) => ({ ...rows, totals }));

/** Dòng của `GET /reports/receivables` — công nợ MỘT khách / top khách theo dư nợ (hạn mức, dư nợ tính hạn mức). */
export const customerReceivableDto = z.object({
  customerId: z.string(),
  customerCode: z.string().nullish(),
  customerName: z.string().nullish(),
  currency: z.string().nullish(),
  receivable: money,
  notYetDue: money.nullish(),
  overdue1To30: money.nullish(),
  overdue31To60: money.nullish(),
  overdue61To90: money.nullish(),
  overdueOver90: money.nullish(),
  overdue: money.nullish(),
  /** Đợt trả khi ký đã quá hạn: không nằm trong năm nhóm tuổi nợ (15 §4.3). */
  signingOverdue: money.nullish(),
  /** `receivable + committedNotReached` (15 BR-10): số kiểm tra hạn mức tính. */
  exposure: money.nullish(),
  /** Null = khách chưa được cấp hạn mức. */
  creditLimit: money.nullish(),
});
export const customerReceivablesDto = z
  .object({ rows: bePageSchema(customerReceivableDto) })
  .transform(({ rows }) => rows);

/** Giao dịch ngân hàng ở "Cần xử lý hôm nay" (`GET /bank-transactions`). */
export const urgentBankTransactionDto = z.object({
  id: z.string(),
  amount: money,
  currency: z.string().default("VND"),
  content: z.string().nullish(),
  gateway: z.string().nullish(),
  transactionAt: z.string().nullish(),
  receivedAt: z.string(),
});
export const urgentBankTransactionsDto = bePageSchema(urgentBankTransactionDto);

/** Hoá đơn ở "Cần xử lý hôm nay" (`GET /einvoices?status=REJECTED`). */
export const urgentEInvoiceDto = z.object({
  id: z.string(),
  code: z.string(),
  customerId: z.string(),
  buyerName: z.string().nullish(),
  invoiceNumber: z.number().int().nullish(),
  grandTotal: money,
  rejectionCode: z.string().nullish(),
});
export const urgentEInvoicesDto = bePageSchema(urgentEInvoiceDto);

/** Phiếu thu của một khách kèm giao dịch SePay nó được lập từ (`bankTransaction`, null với phiếu lập tay). */
export const customerReceiptDto = z.object({
  receiptId: z.string(),
  /** P8: phiếu đối trừ khoản trừ (`kind = OFFSET`) không có mã sao kê — BE bỏ trường. */
  reference: z.string().nullish(),
  kind: z.string().nullish(),
  receivedOn: isoDate,
  amount: money,
  currency: z.string().default("VND"),
  status: z.string(),
  bankTransaction: z
    .object({
      id: z.string(),
      providerTransactionId: z.string().nullish(),
      bankReference: z.string().nullish(),
      gateway: z.string().nullish(),
      transactionAt: z.string().nullish(),
    })
    .nullish(),
});
export const customerReceiptsDto = bePageSchema(customerReceiptDto);
