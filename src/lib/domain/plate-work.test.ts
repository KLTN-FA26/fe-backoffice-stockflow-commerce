import { describe, expect, it } from "vitest";

import { platePriceText, plateWorkLines, plateWorkSchema } from "./plate-work";

/** The money format puts a no-break space before the currency. */
const plain = (text: string) => text.replaceAll("\u00a0", " ");
const SET = "77777777-0000-4000-8000-000000000001";
const making = (over: Record<string, unknown> = {}) => ({
  plateSetId: SET,
  cause: "NEW_DESIGN",
  plateCount: 3,
  unitPrice: 500_000,
  amount: 1_500_000,
  ...over,
});
const work = (over: Record<string, unknown> = {}) =>
  plateWorkSchema.parse({
    decision: "REQUIRED",
    reason: "FIRST_MAKING",
    methodCode: "FLEXO",
    methodName: "In flexo",
    totalPlates: 3,
    makings: [making()],
    ...over,
  });
const texts = (over?: Record<string, unknown>, withAmount?: boolean) =>
  plateWorkLines(work(over), withAmount).map((line) => plain(line.text));

describe("plateWorkLines: việc trước, tiền sau", () => {
  it.each([
    ["làm mới", making(), "Làm mới 3 bản × 500.000 ₫"],
    ["làm mỗi lần in", making({ cause: "PER_RUN" }), "Làm mỗi lần in 3 bản × 500.000 ₫"],
    ["làm lại hết hạn", making({ cause: "REMAKE_EXPIRED" }), "Làm lại · hết hạn 3 bản × 500.000 ₫"],
    ["làm lại mòn", making({ cause: "REMAKE_WORN" }), "Làm lại · mòn 3 bản × 500.000 ₫"],
    ["chưa có giá", making({ unitPrice: null, amount: null }), "Làm mới 3 bản · Chưa có giá"],
    ["sửa tay: còn số tiền", making({ unitPrice: null }), "Làm mới 3 bản · 1.500.000 ₫"],
    ["không biết số bản", making({ plateCount: null }), "Làm mới × 500.000 ₫"],
    ["bộ khuôn không còn số bản", making({ plateCount: 0 }), "Làm mới × 500.000 ₫"],
    ["nguyên do lạ", making({ cause: "SOMETHING_NEW" }), "Làm khuôn 3 bản × 500.000 ₫"],
    ["không nguyên do", making({ cause: null }), "Làm khuôn 3 bản × 500.000 ₫"],
  ])("%s", (_name, one, text) => {
    expect(texts({ makings: [one] })).toEqual([text]);
  });

  it("bù thêm nói số bản làm trên cả bộ; không biết cả bộ thì chỉ số bản làm", () => {
    const partial = making({ cause: "PARTIAL", plateCount: 1, amount: 500_000 });
    expect(texts({ totalPlates: 4, makings: [partial] })).toEqual(["Bù thêm 1/4 bản × 500.000 ₫"]);
    expect(texts({ totalPlates: null, makings: [partial] })).toEqual(["Bù thêm 1 bản × 500.000 ₫"]);
  });

  it("nhiều lần làm: mỗi lần một dòng, dòng chưa có giá được đánh dấu", () => {
    const lines = plateWorkLines(
      work({
        totalPlates: 4,
        makings: [
          making({ plateCount: 4, amount: 2_000_000 }),
          making({
            plateSetId: `${SET}-2`,
            cause: "PARTIAL",
            plateCount: 1,
            unitPrice: null,
            amount: null,
          }),
        ],
      }),
    );
    expect(lines.map((line) => [plain(line.text), line.waiting])).toEqual([
      ["Làm mới 4 bản × 500.000 ₫", false],
      ["Bù thêm 1/4 bản · Chưa có giá", true],
    ]);
  });

  it("kèm thành tiền ở chỗ không có cột tiền; chưa có giá thì không", () => {
    expect(texts({}, true)).toEqual(["Làm mới 3 bản × 500.000 ₫ = 1.500.000 ₫"]);
    expect(texts({ makings: [making({ unitPrice: null })] }, true)).toEqual([
      "Làm mới 3 bản · 1.500.000 ₫",
    ]);
  });

  it("dùng lại; không thu vì ai khác trả thì nói ai", () => {
    const refused = (reason: string | null, totalPlates: number | null = 3) =>
      texts({ decision: "REFUSED", reason, totalPlates, makings: [] });
    expect(refused("USABLE_SET")).toEqual(["Dùng lại 3 bản"]);
    expect(refused("USABLE_SET", null)).toEqual(["Dùng lại"]);
    // A sent quote keeps the decision without its reason
    expect(refused(null)).toEqual(["Dùng lại 3 bản"]);
    expect(refused("COMPANY_BORNE")).toEqual(["3 bản · Công ty chịu"]);
    expect(refused("FEE_CARRIED", null)).toEqual(["Đơn khác đã thu"]);
  });

  it("chưa biết phải làm gì: nói điều còn chờ", () => {
    const waiting = (reason: string | null) =>
      plateWorkLines(work({ decision: "NOT_READY", reason, makings: [] }));
    expect(waiting("PLATE_REMAKE_COST_MISSING")).toMatchObject([
      { text: "Chờ quyết làm lại", waiting: true },
    ]);
    expect(waiting("PLATE_COST_MISSING")).toMatchObject([
      { text: "Chưa có giá khuôn", waiting: true },
    ]);
    expect(waiting(null)).toHaveLength(1);
  });

  it("BE trước bảng giá khuôn: chỉ có quyết định và lý do", () => {
    const old = plateWorkSchema.parse({ decision: "REQUIRED", reason: "PER_RUN" });
    expect(old.makings).toEqual([]);
    expect(plateWorkLines(old)).toHaveLength(1);
    expect(plateWorkLines(plateWorkSchema.parse({ decision: "REQUIRED" }))).toEqual([]);
  });
});

describe("platePriceText: tiền khuôn trước khi quyết", () => {
  it.each([
    [{ plateCount: 3, unitPrice: 500_000 }, "3 bản × 500.000 ₫ = 1.500.000 ₫"],
    [{ plateCount: null, unitPrice: 500_000 }, "500.000 ₫ / bản"],
    [{ plateCount: 3, unitPrice: null }, "3 bản · Chưa có giá"],
    [{ plateCount: null, unitPrice: null }, "Chưa có giá"],
  ])("%j", (price, text) => {
    expect(plain(platePriceText(price))).toBe(text);
  });
});
