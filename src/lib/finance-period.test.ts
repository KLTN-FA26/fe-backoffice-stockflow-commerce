import { describe, expect, it } from "vitest";

import {
  periodRangeOrNull,
  presetPeriodRange,
  resolveFinancePeriod,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
} from "./finance-period";

// 2026-12-05 is a Saturday (so the week started on Monday 2026-11-30, the month on 12-01, the quarter on 10-01).
const SATURDAY = "2026-12-05";

describe("kỳ của màn tài chính (Hôm nay · Tuần này · Tháng này · Quý này · Tuỳ chọn)", () => {
  it("Hôm nay = một ngày", () => {
    expect(presetPeriodRange("today", SATURDAY)).toEqual({ from: SATURDAY, to: SATURDAY });
  });

  it("Tuần này bắt đầu từ thứ Hai và kết thúc hôm nay", () => {
    expect(presetPeriodRange("week", SATURDAY)).toEqual({ from: "2026-11-30", to: SATURDAY });
  });

  it("tuần: chủ nhật thuộc tuần trước, thứ Hai là ngày đầu tuần", () => {
    expect(startOfWeek("2026-12-06")).toBe("2026-11-30"); // Chủ nhật
    expect(startOfWeek("2026-12-07")).toBe("2026-12-07"); // thứ Hai
    expect(startOfWeek("2026-12-01")).toBe("2026-11-30"); // thứ Ba
    expect(startOfWeek("2026-01-01")).toBe("2025-12-29"); // qua đầu năm
  });

  it("Tháng này từ ngày 1 đến hôm nay", () => {
    expect(presetPeriodRange("month", SATURDAY)).toEqual({ from: "2026-12-01", to: SATURDAY });
    expect(startOfMonth("2026-02-28")).toBe("2026-02-01");
  });

  it("Quý này bắt đầu tháng 1, 4, 7 hoặc 10", () => {
    expect(presetPeriodRange("quarter", SATURDAY)).toEqual({ from: "2026-10-01", to: SATURDAY });
    expect(startOfQuarter("2026-03-31")).toBe("2026-01-01");
    expect(startOfQuarter("2026-04-01")).toBe("2026-04-01");
    expect(startOfQuarter("2026-09-30")).toBe("2026-07-01");
  });

  it("không có gì trên URL → Tháng này (mặc định đã duyệt)", () => {
    const period = resolveFinancePeriod(null, null, null, SATURDAY);
    expect(period.preset).toBe("month");
    expect(period.range).toEqual({ from: "2026-12-01", to: SATURDAY });
    expect(period.error).toBeNull();
  });

  it("period=week trên URL → Tuần này; giá trị lạ → Tháng này", () => {
    expect(resolveFinancePeriod("week", null, null, SATURDAY).range.from).toBe("2026-11-30");
    expect(resolveFinancePeriod("year", null, null, SATURDAY).preset).toBe("month");
  });

  it("chỉ có from / to (link từ danh sách drill-down) → Tuỳ chọn đúng khoảng đó", () => {
    const period = resolveFinancePeriod(null, "2026-11-01", "2026-11-30", SATURDAY);
    expect(period.preset).toBe("custom");
    expect(period.range).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(period.error).toBeNull();
  });

  it("link cũ của báo cáo chỉ mang một đầu ngày → giữ ngày đó; thiếu ngày đầu thì từ mùng 1 của tháng ấy", () => {
    expect(resolveFinancePeriod(null, "2026-11-20", null, SATURDAY)).toEqual({
      preset: "custom",
      range: { from: "2026-11-20", to: SATURDAY },
      error: null,
    });
    expect(resolveFinancePeriod(null, null, "2026-12-03", SATURDAY).range).toEqual({
      from: "2026-12-01",
      to: "2026-12-03",
    });
    // The old reports opened such a link without an error: a past month runs from its own 1st
    expect(resolveFinancePeriod(null, null, "2026-11-20", SATURDAY)).toEqual({
      preset: "custom",
      range: { from: "2026-11-01", to: "2026-11-20" },
      error: null,
    });
  });

  it("Tuỳ chọn dài đúng 366 ngày hợp lệ, 367 ngày bị chặn (BE 400)", () => {
    // 2027-12-31 − 365 ngày = 2027-01-01 (365 ngày) … dùng năm nhuận 2028: 366 ngày
    const ok = resolveFinancePeriod("custom", "2028-01-01", "2028-12-31", SATURDAY);
    expect(ok.error).toBeNull();
    const tooLong = resolveFinancePeriod("custom", "2027-12-31", "2028-12-31", SATURDAY);
    expect(tooLong.error).toBe("tooLong");
    expect(periodRangeOrNull(tooLong)).toBeNull();
    // An endpoint with a longer limit of its own (the invoice register: 401 days)
    expect(
      resolveFinancePeriod("custom", "2027-12-31", "2028-12-31", SATURDAY, 401).error,
    ).toBeNull();
  });

  it("Tuỳ chọn sai: ngược, không có thật, thiếu ngày → lỗi, không gửi BE", () => {
    expect(resolveFinancePeriod("custom", "2026-12-05", "2026-12-01", SATURDAY).error).toBe(
      "reversed",
    );
    expect(resolveFinancePeriod("custom", "2026-02-31", "2026-03-05", SATURDAY).error).toBe(
      "invalid",
    );
    expect(resolveFinancePeriod("custom", null, null, SATURDAY).error).toBe("invalid");
    expect(periodRangeOrNull(resolveFinancePeriod("custom", null, null, SATURDAY))).toBeNull();
  });
});
