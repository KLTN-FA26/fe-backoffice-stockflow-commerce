/** Goong contract 04/12: a warehouse whose address has no point yet → NO_ORIGIN, no total; Sales pick the band by hand. */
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

it("NO_ORIGIN → câu ngắn nói Sale làm gì, không có bảng phí", () => {
  render(<DistanceFeeBreakdown fee={{ ...base, status: "NO_ORIGIN" }} />);
  expect(screen.getByText(D.statuses.NO_ORIGIN)).toBeVisible();
  expect(D.statuses.NO_ORIGIN).toBe("Kho chưa có toạ độ");
  expect(screen.queryByText(/NO_ORIGIN/)).toBeNull();
  expect(screen.queryByRole("table")).toBeNull();
});

it("BAND_BY_HAND sau khi Sale chọn mốc → hiện mốc chọn bằng tay, không thêm khung cảnh báo", () => {
  render(
    <DistanceFeeBreakdown
      fee={{ ...base, status: "BAND_BY_HAND", bandCode: "B2", bandChosenByHand: true }}
    />,
  );
  expect(screen.getByText("B2")).toBeVisible();
  expect(screen.getByText(`(${D.bandByHand})`)).toBeVisible();
  expect(screen.queryByText(D.statuses.BAND_BY_HAND)).toBeNull();
});
