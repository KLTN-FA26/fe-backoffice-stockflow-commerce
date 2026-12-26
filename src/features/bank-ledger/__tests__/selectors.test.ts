import { describe, expect, it } from "vitest";

import { BANK_TRANSACTION_STATUS_BY_API } from "@/constants/bank-transaction";
import { BANK_LEDGER_LABELS } from "@/constants/labels-bank-ledger";
import { statusLabelVi } from "@/lib/status-map";

import { bankLedgerDto } from "../schemas";
import {
  balanceMovesCalc,
  checkOutcome,
  compareWithSepay,
  differingBalanceRows,
  filterRows,
  inByMatchCalc,
  inPartFilter,
  matchOf,
  matchPill,
  openingOfDay,
  sepayCalc,
  tileFilter,
} from "../selectors";

import { LEDGER, LEDGER_NO_OPENING, OPENING_ENTRY } from "./ledger-fixtures";

import type { BankTransactionApiStatus } from "@/constants/bank-transaction";

const ledger = bankLedgerDto.parse(LEDGER);
const noOpening = bankLedgerDto.parse(LEDGER_NO_OPENING);

describe("trạng thái của dòng, bằng chữ của Giao dịch ngân hàng", () => {
  it.each([
    ["MATCHED", "IN", "Đã lập phiếu thu", "positive"],
    ["UNMATCHED", "IN", "Chờ xử lý", "warning"],
    ["UNMATCHED", "OUT", "Chưa khớp hoàn tiền", "warning"],
    ["REFUND_MATCHED", "OUT", "Khớp hoàn tiền", "positive"],
    ["IGNORED", "IN", "Đã bỏ qua", "neutral"],
    ["UNKNOWN", "OUT", "Không rõ", "neutral"],
  ] as const)("%s %s → %s (%s)", (match, direction, label, tone) => {
    expect(matchPill(match, direction)).toEqual({ label, tone });
  });

  it("the two bank screens call one record the same", () => {
    const word = (status: BankTransactionApiStatus) =>
      statusLabelVi(BANK_TRANSACTION_STATUS_BY_API[status], "payment");
    const { matches } = BANK_LEDGER_LABELS.table;
    expect(matches.MATCHED).toBe(word("APPLIED"));
    expect(matches.UNMATCHED).toBe(word("NEEDS_REVIEW"));
    expect(matches.IGNORED).toBe(word("IGNORED"));
  });

  it("matchOf chỉ nhận giá trị đã biết", () => {
    expect(matchOf("UNMATCHED")).toBe("UNMATCHED");
    expect(matchOf("nope")).toBeNull();
    expect(matchOf(null)).toBeNull();
  });
});

describe("lọc dòng & đích của ô số", () => {
  it("ô Tiền vào / Tiền ra → bảng lọc đúng chiều, số dòng bằng số giao dịch của ô", () => {
    expect(filterRows(ledger.rows, tileFilter("IN"))).toHaveLength(ledger.in.count);
    expect(filterRows(ledger.rows, tileFilter("OUT"))).toHaveLength(ledger.out.count);
  });

  it("một phần của tiền vào → dòng tiền VÀO đúng trạng thái; không lọc = mọi dòng", () => {
    expect(filterRows(ledger.rows, inPartFilter("UNMATCHED")).map((row) => row.id)).toEqual([
      "bt-1",
    ]);
    expect(filterRows(ledger.rows, { direction: null, match: null })).toHaveLength(5);
  });
});

describe("bốn phép đối chiếu — ok null là 'chưa đối chiếu được'", () => {
  it("checkOutcome: true → ok, false → differs, null → unknown (không phải ✓ / ✗)", () => {
    expect(checkOutcome(true)).toBe("ok");
    expect(checkOutcome(false)).toBe("differs");
    expect(checkOutcome(null)).toBe("unknown");
  });

  it("phép 1 có số thật: cuối − đầu = vào − ra", () => {
    const calc = balanceMovesCalc(ledger.checks);
    expect(calc).toEqual({ outcome: "ok", balanceChange: 68_900_000, flow: 68_900_000, gap: 0 });
  });

  it("phép 1 chưa nhập số dư đầu kỳ: không có vế trái, không có chênh lệch, vế vào − ra vẫn có", () => {
    const calc = balanceMovesCalc(noOpening.checks);
    expect(calc).toEqual({ outcome: "unknown", balanceChange: null, flow: 68_900_000, gap: null });
  });

  it("phép 2: lệch SePay → chênh lệch; SePay không gửi số dư → unknown", () => {
    const differs = { ...ledger.checks, sepayBalance: { ok: false, closing: 100, sepay: 70 } };
    expect(sepayCalc(differs)).toEqual({ outcome: "differs", closing: 100, sepay: 70, gap: 30 });
    const none = { ...ledger.checks, sepayBalance: { ok: null, closing: 100, sepay: null } };
    expect(sepayCalc(none)).toMatchObject({ outcome: "unknown", gap: null });
  });

  it("phép 3: ba phần cộng lại bằng tiền vào", () => {
    expect(inByMatchCalc(ledger.checks)).toMatchObject({
      outcome: "ok",
      sumOfParts: 73_100_000,
      gap: 0,
    });
  });

  it("dòng lệch: chỉ dòng cả sổ lẫn SePay có số dư mà khác nhau", () => {
    const rows = [
      { ...ledger.rows[0]!, id: "a", balance: 10, sepayBalance: 10 },
      { ...ledger.rows[0]!, id: "b", balance: 10, sepayBalance: 12 },
      { ...ledger.rows[0]!, id: "c", balance: null, sepayBalance: 12 },
      { ...ledger.rows[0]!, id: "d", balance: 10, sepayBalance: null },
    ];
    expect(differingBalanceRows(rows).map((row) => row.id)).toEqual(["b"]);
  });

  it("so số dư với SePay: không có số → none; bằng → match; khác → chênh", () => {
    expect(compareWithSepay(100, null)).toEqual({ kind: "none" });
    expect(compareWithSepay(null, 100)).toEqual({ kind: "none" });
    expect(compareWithSepay(100, 100)).toEqual({ kind: "match", sepay: 100 });
    expect(compareWithSepay(100, 90)).toEqual({ kind: "differs", sepay: 90, gap: 10 });
  });

  it("openingOfDay tìm số dư đã nhập đúng ngày (để gửi version)", () => {
    expect(openingOfDay([OPENING_ENTRY], "2026-12-01")?.version).toBe(3);
    expect(openingOfDay([OPENING_ENTRY], "2026-12-02")).toBeUndefined();
    expect(openingOfDay(undefined, "2026-12-01")).toBeUndefined();
  });
});
