import { describe, expect, it } from "vitest";

import { shortInstallmentName } from "./installment-name";

describe("shortInstallmentName", () => {
  it("drops the leading 'Thanh toán' that every name starts with", () => {
    expect(shortInstallmentName("Thanh toán trước khi ký")).toBe("Trước khi ký");
    expect(shortInstallmentName("Thanh toán sau giao hàng 30 ngày")).toBe("Sau giao hàng 30 ngày");
    expect(shortInstallmentName(" thanh toán khi ký ")).toBe("Khi ký");
  });

  it("keeps a name that would say nothing without it, and any other name", () => {
    expect(shortInstallmentName("Thanh toán đợt 2")).toBe("Thanh toán đợt 2");
    expect(shortInstallmentName("Thanh toán")).toBe("Thanh toán");
    expect(shortInstallmentName("Đặt cọc khi ký")).toBe("Đặt cọc khi ký");
  });
});
