import { describe, expect, it } from "vitest";

import {
  currencyFractionDigits,
  fitsCurrencyScale,
  formatCompact,
  formatCompactPair,
  formatDecimalMoney,
  formatMillions,
  formatMoney,
  formatMoneyShort,
  hasShortForm,
  moneyDisplay,
} from "./money";

describe("formatMoney", () => {
  it("formats VND without decimals", () => {
    expect(formatMoney(1500000, "VND")).toMatch(/1\.500\.000\s?₫/);
  });

  it("keeps a non-VND currency instead of re-labelling it as VND", () => {
    const eur = formatMoney(750, "EUR");
    expect(eur).toContain("€");
    expect(eur).not.toContain("₫");
  });

  it("falls back to '<amount> <CODE>' for a code Intl does not accept", () => {
    expect(formatMoney(10, "ZZ")).toContain("ZZ");
  });

  it("compact form only abbreviates VND", () => {
    expect(formatCompact(2_500_000_000, "VND")).toContain("tỷ");
    expect(formatCompact(2_500, "USD")).toContain("$");
  });

  it("formatCompactPair: hạn mức đã dùng / hạn mức, VND không ký hiệu, dưới 1 triệu giữ nguyên", () => {
    expect(formatCompactPair(210_000_000, 1_500_000_000)).toBe("210 tr / 1,5 tỷ");
    expect(formatCompactPair(850_000, 2_000_000)).toBe("850.000 / 2 tr");
    expect(formatCompactPair(10, 20, "USD")).toContain("$");
  });
});

describe("currencyFractionDigits / fitsCurrencyScale (khớp BE Money HALF_UP)", () => {
  it("VND 0 chữ số thập phân, USD/CNY/EUR 2", () => {
    expect(currencyFractionDigits("VND")).toBe(0);
    expect(currencyFractionDigits("USD")).toBe(2);
    expect(currencyFractionDigits("CNY")).toBe(2);
    expect(currencyFractionDigits("EUR")).toBe(2);
  });

  it("VND có phần lẻ → không hợp lệ (BE sẽ làm tròn)", () => {
    expect(fitsCurrencyScale(1000, "VND")).toBe(true);
    expect(fitsCurrencyScale(1000.5, "VND")).toBe(false);
  });

  it("USD tối đa 2 chữ số thập phân, chịu được sai số float", () => {
    expect(fitsCurrencyScale(0.1 + 0.2, "USD")).toBe(true);
    expect(fitsCurrencyScale(12.34, "USD")).toBe(true);
    expect(fitsCurrencyScale(12.345, "USD")).toBe(false);
  });
});

describe("formatMoney theo số chữ số thập phân ISO", () => {
  it("JPY không có phần lẻ (giống VND), EUR giữ 2 chữ số", () => {
    expect(formatMoney(1234.5, "JPY")).not.toMatch(/[.,]50?/);
    expect(formatMoney(12.5, "EUR")).toMatch(/12,50/);
  });
});

describe("formatDecimalMoney (chuỗi BigDecimal)", () => {
  it("giữ chữ số lẻ có trong chuỗi, kể cả với VND, không làm tròn", () => {
    expect(formatDecimalMoney("12500.5", "VND")).toMatch(/12\.500,5\s?₫/);
    expect(formatDecimalMoney("100", "VND")).toMatch(/^100\s?₫$/);
  });

  it("không đi qua số thực: giá 18 chữ số có nghĩa hiện đúng từng chữ số", () => {
    expect(formatDecimalMoney("9999999999999999.99", "VND")).toMatch(
      /9\.999\.999\.999\.999\.999,99\s?₫/,
    );
  });

  it("tiền tệ lạ → '<số> <MÃ>'; chuỗi không phải số giữ nguyên", () => {
    expect(formatDecimalMoney("10.5", "ZZ")).toBe("10,5 ZZ");
    expect(formatDecimalMoney("abc", "VND")).toBe("abc VND");
  });
});

describe("formatMoneyShort (ô số liệu: viết đủ 'triệu' / 'tỷ', không 'tr')", () => {
  it("triệu: một chữ số thập phân, dấu phẩy Việt", () => {
    expect(formatMoneyShort(263_145_000)).toBe("263,1 triệu");
    expect(formatMoneyShort(41_200_000)).toBe("41,2 triệu");
    expect(formatMoneyShort(1_000_000)).toBe("1 triệu");
  });

  it("tỷ: hai chữ số thập phân", () => {
    expect(formatMoneyShort(1_250_000_000)).toBe("1,25 tỷ");
    expect(formatMoneyShort(2_000_000_000)).toBe("2 tỷ");
    expect(formatMoneyShort(12_345_678_901)).toBe("12,35 tỷ");
  });

  it("làm tròn theo số hiển thị: sát 1 tỷ lên 'tỷ', không 'nghìn triệu'", () => {
    expect(formatMoneyShort(999_949_999)).toBe("999,9 triệu");
    expect(formatMoneyShort(999_950_000)).toBe("1 tỷ");
  });

  it("dưới 1 triệu và 0: dạng đầy đủ, không mất số", () => {
    expect(formatMoneyShort(850_000)).toMatch(/^850\.000\s?₫$/);
    expect(formatMoneyShort(40_000)).toMatch(/^40\.000\s?₫$/);
    expect(formatMoneyShort(0)).toMatch(/^0\s?₫$/);
  });

  it("số âm giữ dấu trừ", () => {
    expect(formatMoneyShort(-263_145_000)).toBe("-263,1 triệu");
    expect(formatMoneyShort(-1_250_000_000)).toBe("-1,25 tỷ");
  });

  it("không bao giờ dùng chữ viết tắt 'tr'", () => {
    for (const value of [1_500_000, 263_145_000, 999_950_000, 5_000_000_000]) {
      expect(formatMoneyShort(value)).not.toMatch(/\btr\b/);
    }
  });

  it("hasShortForm: chỉ từ 1 triệu trở lên (dưới đó dòng đầy đủ trùng dòng rút gọn)", () => {
    expect(hasShortForm(999_999)).toBe(false);
    expect(hasShortForm(1_000_000)).toBe(true);
    expect(hasShortForm(-2_000_000)).toBe(true);
  });
});

describe("formatMillions (trục biểu đồ, đơn vị nói một lần ở tiêu đề)", () => {
  it("triệu đồng không kèm đơn vị", () => {
    expect(formatMillions(13_000_000)).toBe("13");
    expect(formatMillions(1_500_000)).toBe("1,5");
    expect(formatMillions(0)).toBe("0");
    expect(formatMillions(67_600_000)).toBe("68");
  });
});

describe("moneyDisplay", () => {
  it("short form on top, the full figure beneath; one line only under a million", () => {
    expect(moneyDisplay(263_145_000)).toEqual({
      short: "263,1 triệu",
      fullBelow: formatMoney(263_145_000, "VND"),
    });
    expect(moneyDisplay(850_000)).toEqual({
      short: formatMoney(850_000, "VND"),
      fullBelow: null,
    });
  });
});
