import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TripCodes, isScannableTripCode } from "./TripCodes";

describe("TripCodes — mã chuyến dạng mã quét (BR-24)", () => {
  it("mã chuyến của hệ thống: QR + mã vạch Code 128 có tên truy cập", () => {
    render(<TripCodes value="SFC-HAN-261211-001-7" />);
    expect(screen.getByRole("img", { name: /QR.*SFC-HAN-261211-001-7/ })).toBeInTheDocument();
    const bars = screen.getByRole("img", { name: /Mã vạch.*SFC-HAN-261211-001-7/ });
    expect(bars.querySelectorAll("rect").length).toBeGreaterThan(10);
  });

  it("mã khác dạng (chữ thường / ký tự lạ) chỉ là chữ, không vẽ mã", () => {
    for (const value of ["vd-20261203-9507", "GHN 1", ""]) {
      expect(isScannableTripCode(value)).toBe(false);
    }
    const { container } = render(<TripCodes value="vd-1" />);
    expect(container).toBeEmptyDOMElement();
  });
});
