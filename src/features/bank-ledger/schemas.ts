/**
 * Sổ dòng tiền — schema tại biên API (BE `BankLedgerController`, `BankLedgerResponses`, resource `payment-bank-ledger`).
 * Tiền là JSON number (BE `BigDecimal` đồng nguyên), ngày `YYYY-MM-DD` giờ Việt Nam. BE VIẾT RA mọi null (`ALWAYS`): "chưa
 * có số dư đầu kỳ", "SePay không gửi số dư", "chưa đối chiếu được" là câu trả lời màn đọc — nên các trường mang nghĩa đó là
 * `.nullable()` (thiếu khoá = sai hợp đồng, màn báo lỗi chứ không đọc thành 0). Chữ mô tả (nội dung, mã tham chiếu…) đọc khoan
 * dung bằng `.nullish()`. Giá trị `match` / `source` BE thêm sau đọc thành `UNKNOWN`, không làm hỏng cả sổ.
 */

import { z } from "zod";

import {
  BANK_LEDGER_DIRECTIONS,
  BANK_LEDGER_MATCHES,
  BANK_LEDGER_OPENING_SOURCES,
  BANK_LEDGER_UNKNOWN,
} from "@/constants/bank-ledger";
import { bePageSchema } from "@/lib/api/page-schema";
import { isoDate } from "@/lib/validation/primitives";

const money = z.number();
const count = z.number().int().nonnegative();

const moneyCount = z.object({ amount: money, count });

const match = z.union([
  z.enum(BANK_LEDGER_MATCHES),
  z.string().transform((): typeof BANK_LEDGER_UNKNOWN => BANK_LEDGER_UNKNOWN),
]);

const openingSource = z.union([
  z.enum(BANK_LEDGER_OPENING_SOURCES),
  z.string().transform((): typeof BANK_LEDGER_UNKNOWN => BANK_LEDGER_UNKNOWN),
]);

export const bankLedgerAccountDto = z.object({
  accountNumber: z.string().nullable(),
  bankName: z.string().nullable(),
});

/** Số dư đầu kỳ: `ENTERED` = nhập đúng cho ngày đầu kỳ; `DERIVED` = nhập cho ngày trước, cộng giao dịch ngân hàng đến đầu kỳ. */
export const bankLedgerOpeningDto = z.object({
  balance: money,
  source: openingSource,
  enteredOn: isoDate,
  enteredBy: z.string().nullish(),
  enteredByName: z.string().nullish(),
  enteredAt: z.string().nullish(),
  note: z.string().nullish(),
  /** Số dư SePay báo sau giao dịch cuối trước kỳ; `null` = không có để so. */
  sepayBalance: money.nullable(),
});

export const bankLedgerRowDto = z.object({
  id: z.string(),
  transactionAt: z.string(),
  providerTransactionId: z.string().nullish(),
  content: z.string().nullish(),
  gateway: z.string().nullish(),
  bankReference: z.string().nullish(),
  subAccount: z.string().nullish(),
  direction: z.enum(BANK_LEDGER_DIRECTIONS),
  amount: money,
  /** Số dư của sổ sau dòng này; `null` khi chưa nhập số dư đầu kỳ. */
  balance: money.nullable(),
  /** Số dư SePay báo sau giao dịch này; `null` khi SePay không gửi. */
  sepayBalance: money.nullable(),
  match,
  receiptId: z.string().nullish(),
  receiptReference: z.string().nullish(),
  refundRecordId: z.string().nullish(),
  refundReference: z.string().nullish(),
  orderNumber: z.string().nullish(),
  customerId: z.string().nullish(),
  customerName: z.string().nullish(),
});

/** Bốn phép đối chiếu: `ok` là `null` khi không đủ dữ kiện để kết luận (chưa nhập số dư đầu kỳ / SePay không gửi số dư). */
export const bankLedgerChecksDto = z.object({
  balanceMoves: z.object({
    ok: z.boolean().nullable(),
    opening: money.nullable(),
    in: money,
    out: money,
    closing: money.nullable(),
  }),
  sepayBalance: z.object({
    ok: z.boolean().nullable(),
    closing: money.nullable(),
    sepay: money.nullable(),
  }),
  inByMatch: z.object({
    ok: z.boolean(),
    in: money,
    matched: money,
    unmatched: money,
    ignored: money,
  }),
  manualReceipts: z.object({ count, amount: money }),
});

export const bankLedgerDto = z.object({
  account: bankLedgerAccountDto,
  from: isoDate,
  to: isoDate,
  /** `null` khi Kế toán chưa nhập số dư nào vào hoặc trước ngày đầu kỳ: khi đó `closing` và số dư từng dòng cũng `null`. */
  opening: bankLedgerOpeningDto.nullable(),
  in: moneyCount,
  out: moneyCount,
  closing: money.nullable(),
  byMatch: z.object({
    matched: moneyCount,
    unmatched: moneyCount,
    ignored: moneyCount,
    refundMatched: moneyCount,
  }),
  rows: z.array(bankLedgerRowDto),
  checks: bankLedgerChecksDto,
});

/** `GET /bank-ledger/manual-receipts` — phiếu thu RECORDED trong kỳ mà không có giao dịch ngân hàng phía sau. */
export const manualReceiptDto = z.object({
  receiptId: z.string(),
  reference: z.string(),
  receivedOn: isoDate,
  amount: money,
  customerId: z.string().nullish(),
  customerCode: z.string().nullish(),
  customerName: z.string().nullish(),
  note: z.string().nullish(),
  recordedBy: z.string().nullish(),
  recordedByName: z.string().nullish(),
  recordedAt: z.string().nullish(),
});
export const manualReceiptPageDto = bePageSchema(manualReceiptDto);

/** Số dư đầu ngày Kế toán đã nhập (`GET /bank-ledger/openings`, trả của `PUT /openings/{day}`); `version` để sửa lại. */
export const openingBalanceDto = z.object({
  id: z.string(),
  balanceOn: isoDate,
  balance: money,
  note: z.string().nullish(),
  enteredBy: z.string().nullish(),
  enteredByName: z.string().nullish(),
  enteredAt: z.string().nullish(),
  version: z.number().int().nonnegative(),
});
export const openingBalanceListDto = z.array(openingBalanceDto);
