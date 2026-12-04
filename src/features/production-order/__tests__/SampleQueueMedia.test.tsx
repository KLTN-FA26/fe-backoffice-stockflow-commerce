import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS, PRODUCTION_SAMPLE_API } from "@/constants";

import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { PRODUCTION_ACTORS, bePage } from "../__fixtures__/production-order";
import { sampleRound, sampleRounds, skuLine, SKU_LINES } from "../__fixtures__/sample-rounds";
import { SampleQueuePage } from "../components/sample-queue/SampleQueuePage";

afterEach(() => vi.restoreAllMocks());

it("NEEDS_MEDIA shows missing photos and opens the existing add-media dialog for its round", async () => {
  const view = sampleRounds({
    productionOrderId: "p",
    waitingRoundId: "r2",
    lines: [skuLine(0, "PENDING")],
    rounds: [
      sampleRound({
        id: "r2",
        roundNo: 2,
        media: [],
        skus: [{ ...SKU_LINES[0], media: [] }],
      }),
    ],
  });
  const api = mockProductionApi(PRODUCTION_ACTORS.coordinator, {
    get: {
      [PRODUCTION_SAMPLE_API.queue]: () =>
        bePage([
          {
            productionOrderId: "p",
            code: "PRD-1",
            status: "SAMPLE_PENDING",
            state: "NEEDS_MEDIA",
            salesOrderId: "o",
            needByDate: "2026-12-20",
            roundId: "r2",
            roundNo: 2,
            skuCount: 1,
            skus: [{ ...SKU_LINES[0], hasMedia: false }],
          },
        ]),
      "/production-orders/p/sample-rounds": () => view,
    },
  });
  renderProductionScreen(<SampleQueuePage />, "u-test", "?state=NEEDS_MEDIA");
  expect(await screen.findByText("Chưa có ảnh")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: /Thêm ảnh.*PRD-1/ }));
  const dialog = await screen.findByRole("dialog");
  expect(
    await within(dialog).findByRole("button", { name: PRODUCTION_LABELS.sample.submitAdd }),
  ).toBeDisabled();
  expect(api.get).toHaveBeenCalledWith("/production-orders/p/sample-rounds", expect.anything());
});
