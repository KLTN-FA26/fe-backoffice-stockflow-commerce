import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { WaybillCodes, isScannableWaybill } from "./WaybillCodes";

describe("WaybillCodes", () => {
  it("mã hệ thống: QR + mã vạch Code 128 có tên truy cập", () => {
    render(<WaybillCodes value="SFC-HAN-261204-007-7" />);
    expect(screen.getByRole("img", { name: /QR.*SFC-HAN-261204-007-7/ })).toBeInTheDocument();
    const bars = screen.getByRole("img", { name: /Mã vạch.*SFC-HAN-261204-007-7/ });
    expect(bars.querySelectorAll("rect").length).toBeGreaterThan(10);
  });

  it("mã dạng cũ (chữ thường / ký tự lạ) chỉ là chữ, không vẽ mã", () => {
    for (const value of ["vd-20261203-9507", "GHN 1", ""]) {
      expect(isScannableWaybill(value)).toBe(false);
    }
    const { container } = render(<WaybillCodes value="vd-1" />);
    expect(container).toBeEmptyDOMElement();
  });
});
