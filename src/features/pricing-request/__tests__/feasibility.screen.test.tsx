/** The coordinator's "Xác nhận đáp ứng" (HOP-DONG-API 20/12 §3.1): facts only, a note, confirm or give back. */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRICING_REQUEST_PERMISSIONS, PRICING_ROUTE_PERMISSIONS } from "@/constants";
import { PRICING_FEASIBILITY_LABELS } from "@/constants/labels-pricing-request-form";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { FeasibilityPage } from "../components/feasibility/FeasibilityPage";
import { pricingRequest } from "./fixtures";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, back: vi.fn() }) }));
afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const L = PRICING_FEASIBILITY_LABELS;
const COORDINATOR = [
  PRICING_REQUEST_PERMISSIONS.viewPage,
  PRICING_REQUEST_PERMISSIONS.read,
  PRICING_ROUTE_PERMISSIONS.viewPage,
  PRICING_ROUTE_PERMISSIONS.read,
  PRICING_ROUTE_PERMISSIONS.update,
];
const request = pricingRequest({ actions: ["CONFIRM_FEASIBILITY", "RETURN_ROUTING"] });
const facts = {
  pricingRequestId: request.id,
  requestNumber: request.requestNumber,
  status: "AWAITING_ROUTE",
  version: request.version,
  customer: { id: "c-1", code: "KH-1", name: request.customerName },
  deliveryAddress: request.deliveryAddress,
  batchCount: 2,
  deliveryDates: [],
  batches: [],
  feasibilityNote: null,
  belowMoqNote: null,
  warehouses: [{ id: "w-1", code: "HCM", name: "Kho HCM", address: "Thủ Đức" }],
  lines: [
    {
      lineId: "l-1",
      lineNo: 1,
      sku: "LY-12OZ",
      productName: "Ly 12oz",
      printMethodCode: "FLEXO",
      printMethodName: "In flexo",
      producers: [{ id: "p-1", code: "AP", name: "Xưởng An Phát", address: "Bình Dương" }],
      unitsPerCarton: 1000,
      cartons: 40,
      totalUnits: 40000,
      batchCartons: [20, 20],
      files: { printReadyUrl: null },
    },
  ],
  totals: { cartons: 40, units: 40000, volumeM3: null, weightKg: null },
  copyText: "",
};

function show(post: Record<string, (params: unknown, body?: unknown) => unknown>) {
  const spies = mockApi(
    "PRODUCTION_COORDINATOR",
    {
      get: {
        [`/pricing-requests/${request.id}`]: () => request,
        [`/pricing-requests/${request.id}/costing-facts`]: () => facts,
      },
      post,
    },
    { extra: COORDINATOR },
  );
  renderScreen(<FeasibilityPage id={request.id} />, "PRODUCTION_COORDINATOR");
  return spies;
}

describe("Xác nhận đáp ứng", () => {
  it("shows the request's facts and who can print, with no producer or warehouse to choose", async () => {
    show({});
    expect(await screen.findByRole("button", { name: L.confirm })).toBeInTheDocument();
    expect(await screen.findByText("Xưởng An Phát")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByText(/Chọn xưởng|Chọn kho/)).not.toBeInTheDocument();
  });

  it("'Đáp ứng được' sends the version and the note, then goes back to the queue", async () => {
    const { post } = show({
      [`/pricing-requests/${request.id}/feasibility-confirmation`]: () => ({
        ...request,
        status: "AWAITING_COST",
      }),
    });
    await userEvent.type(await screen.findByLabelText(L.note), "Kịp cả hai đợt");
    await userEvent.click(screen.getByRole("button", { name: L.confirm }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `/pricing-requests/${request.id}/feasibility-confirmation`,
        {
          version: request.version,
          note: "Kịp cả hai đợt",
        },
      ),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/production/pricing-routes"));
  });

  it("409 PRICING_REQUEST_NO_PRODUCER names the print method and points to 'Trả lại Sale'", async () => {
    show({
      [`/pricing-requests/${request.id}/feasibility-confirmation`]: () => {
        throw apiError(409, "PRICING_REQUEST_NO_PRODUCER", undefined, "x", {
          lines: [
            { lineId: "l-1", lineNo: 1, sku: "LY-12OZ", methodCode: "FLEXO" },
            { lineId: "l-2", lineNo: 2, sku: "LY-16OZ", methodCode: "FLEXO" },
          ],
        });
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: L.confirm }));
    expect(await screen.findByText(L.noProducerFor("FLEXO"))).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});
