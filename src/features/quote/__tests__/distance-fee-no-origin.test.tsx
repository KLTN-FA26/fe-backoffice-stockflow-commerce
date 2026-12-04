/** Goong contract 04/12: a warehouse without a departure point → NO_ORIGIN, no total; Sales pick the band by hand. */
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { DISTANCE_FEE_LABELS as D } from "@/constants/labels-quote-pricing";

import { DistanceFeeBreakdown } from "../components/pricing/DistanceFeeBreakdown";

const base = {
  km: null,
  bandCode: null,
  bandChosenByHand: false,
  policyVersionNo: 3,
  unmeasuredSkus: [],
  batches: [],
  total: null,
};

it("NO_ORIGIN → nhãn ngắn 'Chưa đặt điểm', không có bảng phí", () => {
  render(<DistanceFeeBreakdown fee={{ ...base, status: "NO_ORIGIN" }} />);
  expect(screen.getByText("Chưa đặt điểm")).toBeVisible();
  expect(D.statuses.NO_ORIGIN).toBe("Chưa đặt điểm");
  expect(screen.queryByRole("table")).toBeNull();
});

it("BAND_BY_HAND sau khi Sale chọn mốc → hiện mốc chọn bằng tay", () => {
  render(
    <DistanceFeeBreakdown
      fee={{ ...base, status: "BAND_BY_HAND", bandCode: "B2", bandChosenByHand: true }}
    />,
  );
  expect(screen.getByText("B2")).toBeVisible();
  expect(screen.getByText(D.statuses.BAND_BY_HAND)).toBeVisible();
});
