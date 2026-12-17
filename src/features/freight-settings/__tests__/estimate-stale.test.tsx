import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { SETTINGS_LABELS as L } from "@/constants/labels-settings";
import { FREIGHT_DISTANCE_API as A } from "@/constants/freight-distance";

import { pricingMock } from "@/lib/api/mock-pricing-store";

import { DistanceEstimatePanel } from "../components/DistanceEstimatePanel";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

afterEach(() => vi.restoreAllMocks());
it("ẩn kết quả cũ khi đổi thể tích sau lần tính thành công", async () => {
  const user = userEvent.setup();
  mockApi("SALES_STAFF", {
    get: {
      [A.policy]: () => pricingMock.policies[0],
      // Gộp địa chỉ kho 05/12: kho lấy từ danh mục kho đang hoạt động.
      "/warehouses": () =>
        bePage([{ id: "w1", prefix: "HCM", name: "Kho HCM", address: "KCN", status: "ACTIVE" }]),
    },
    post: {
      [A.estimate]: () => ({
        policyId: "p1",
        distanceStatus: "ROAD",
        distanceKm: 14,
        policyVersionNo: 1,
        bandCode: "B",
        bandChosenByHand: false,
        minimumFee: 50000,
        roundingStep: 1000,
        batches: [
          {
            batchNo: 1,
            volumeM3: 1,
            dropFee: 50000,
            volumeFee: 150000,
            extraKmFee: 0,
            subtotal: 200000,
            minimumApplied: false,
            fee: 200000,
          },
        ],
        total: 200000,
      }),
    },
  });
  renderScreen(<DistanceEstimatePanel />, "SALES_STAFF");
  await user.type(screen.getByLabelText(L.volume), "1");
  // BE: no band → the warehouse the distance starts from is needed.
  await user.click(screen.getByRole("button", { name: `Mở danh sách ${L.warehouse}` }));
  await user.click(await screen.findByRole("option", { name: "HCM · Kho HCM" }));
  await user.click(screen.getByRole("button", { name: L.estimate }));
  expect(await screen.findByText(L.statuses.ROAD)).toBeInTheDocument();
  await user.type(screen.getByLabelText(L.volume), "2");
  expect(screen.queryByText(L.statuses.ROAD)).not.toBeInTheDocument();
});
