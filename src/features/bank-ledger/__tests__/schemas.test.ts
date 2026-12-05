import { describe, expect, it } from "vitest";

import {
  bankLedgerDto,
  manualReceiptPageDto,
  openingBalanceDto,
  openingBalanceListDto,
} from "../schemas";

import {
  LEDGER,
  LEDGER_NO_OPENING,
  MANUAL_RECEIPT,
  OPENING_ENTRY,
  pageOf,
} from "./ledger-fixtures";

describe("schema Sổ dòng tiền (hợp đồng BE `BankLedgerResponses`)", () => {
  it("đọc đúng payload có số dư đầu kỳ: tiền, số dòng, ok, các dòng giữ thứ tự mới nhất trước", () => {
    const ledger = bankLedgerDto.parse(LEDGER);
    expect(ledger.account).toEqual({ accountNumber: "0071001234567", bankName: "Vietcombank" });
    expect(ledger.opening?.balance).toBe(1_204_500_000);
    expect(ledger.opening?.source).toBe("ENTERED");
    expect(ledger.closing).toBe(1_273_400_000);
    expect(ledger.in).toEqual({ amount: 73_100_000, count: 3 });
    expect(ledger.rows.map((row) => row.id)).toEqual(["bt-5", "bt-4", "bt-3", "bt-2", "bt-1"]);
    expect(ledger.checks.balanceMoves.ok).toBe(true);
    expect(ledger.checks.manualReceipts).toEqual({ count: 2, amount: 15_000_000 });
  });

  it("đọc payload chưa nhập số dư: opening / closing / số dư từng dòng / ok đều null — không thành 0", () => {
    const ledger = bankLedgerDto.parse(LEDGER_NO_OPENING);
    expect(ledger.opening).toBeNull();
    expect(ledger.closing).toBeNull();
    expect(ledger.rows.every((row) => row.balance === null)).toBe(true);
    expect(ledger.checks.balanceMoves.ok).toBeNull();
    expect(ledger.checks.sepayBalance.ok).toBeNull();
    expect(ledger.checks.sepayBalance.sepay).toBe(1_273_400_000);
  });

  it("BE KHÔNG viết khoá quan trọng (opening / closing / ok): sai hợp đồng chứ không đọc thành 'chưa nhập'", () => {
    const { opening: _opening, ...withoutOpening } = LEDGER;
    expect(bankLedgerDto.safeParse(withoutOpening).success).toBe(false);
    const { closing: _closing, ...withoutClosing } = LEDGER;
    expect(bankLedgerDto.safeParse(withoutClosing).success).toBe(false);
    const { ok: _ok, ...movesWithoutOk } = LEDGER.checks.balanceMoves;
    const missingOk = { ...LEDGER, checks: { ...LEDGER.checks, balanceMoves: movesWithoutOk } };
    expect(bankLedgerDto.safeParse(missingOk).success).toBe(false);
  });

  it("giá trị match / source BE thêm sau đọc thành UNKNOWN; chiều lạ thì từ chối", () => {
    const row = { ...LEDGER.rows[0], match: "SOMETHING_NEW" };
    const future = { ...LEDGER, opening: { ...LEDGER.opening, source: "IMPORTED" }, rows: [row] };
    const parsed = bankLedgerDto.parse(future);
    expect(parsed.rows[0]?.match).toBe("UNKNOWN");
    expect(parsed.opening?.source).toBe("UNKNOWN");
    const sideways = { ...LEDGER, rows: [{ ...LEDGER.rows[0], direction: "SIDEWAYS" }] };
    expect(bankLedgerDto.safeParse(sideways).success).toBe(false);
  });

  it("trường chữ BE viết null (subAccount, orderNumber, khách…) và số tiền sai kiểu: null được, chữ thì lỗi", () => {
    expect(bankLedgerDto.safeParse(LEDGER).success).toBe(true);
    const badMoney = { ...LEDGER, rows: [{ ...LEDGER.rows[0], amount: "1000000" }] };
    expect(bankLedgerDto.safeParse(badMoney).success).toBe(false);
  });

  it("phiếu thu tay (trang) và số dư đã nhập (danh sách, có version)", () => {
    expect(manualReceiptPageDto.parse(pageOf([MANUAL_RECEIPT])).items[0]?.reference).toBe(
      "PT-1098",
    );
    expect(openingBalanceDto.parse(OPENING_ENTRY).version).toBe(3);
    expect(openingBalanceListDto.parse([OPENING_ENTRY])).toHaveLength(1);
    expect(openingBalanceDto.safeParse({ ...OPENING_ENTRY, version: -1 }).success).toBe(false);
  });
});
