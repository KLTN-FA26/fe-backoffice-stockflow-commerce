/** The coordinator's "Xác nhận đáp ứng" (HOP-DONG-API 20/12 §3.1): facts only, a note, confirm or give back. */

import { screen, waitFor, within } from "@testing-library/react";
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
const HCM = { id: "w-1", code: "HCM", name: "Kho HCM", address: "Thủ Đức" };
const HAN = { id: "w-2", code: "HAN", name: "Kho Hà Nội", address: "Long Biên" };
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
  warehouses: [HCM, HAN],
  lines: [
    {
      lineId: "l-1",
      lineNo: 1,
      sku: "LY-12OZ",
      productName: "Ly 12oz",
      printMethodCode: "FLEXO",
      printMethodName: "In flexo",
      warehouses: [HCM],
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

type Facts = Omit<typeof facts, "lines"> & { lines: Record<string, unknown>[] };

function show(
  post: Record<string, (params: unknown, body?: unknown) => unknown>,
  shown: Facts = facts,
) {
  const spies = mockApi(
    "PRODUCTION_COORDINATOR",
    {
      get: {
        [`/pricing-requests/${request.id}`]: () => request,
        [`/pricing-requests/${request.id}/costing-facts`]: () => shown,
      },
      post,
    },
    { extra: COORDINATOR },
  );
  renderScreen(<FeasibilityPage id={request.id} />, "PRODUCTION_COORDINATOR");
  return spies;
}

describe("Xác nhận đáp ứng", () => {
  it("shows the request's facts and which warehouse prints each line, with nothing to choose", async () => {
    show({});
    expect(await screen.findByRole("button", { name: L.confirm })).toBeInTheDocument();
    const table = await screen.findByRole("region", { name: `${L.warehousesTitle} (1)` });
    expect(within(table).getByRole("listitem")).toHaveTextContent("Kho HCM");
    expect(within(table).queryByText(L.noWarehouse)).not.toBeInTheDocument();
    expect(within(table).queryByText(L.nonePrintsAll)).not.toBeInTheDocument();
    expect(within(table).queryByText("Kho Hà Nội")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByText(/Chọn xưởng|Chọn kho/)).not.toBeInTheDocument();
  });

  it("two lines printed at two different warehouses: no warehouse prints the whole request", async () => {
    const [line] = facts.lines;
    show(
      {},
      {
        ...facts,
        lines: [
          { ...line },
          // A design approved with no print method: the BE leaves both fields out
          {
            ...line,
            lineId: "l-2",
            lineNo: 2,
            sku: "LY-16OZ",
            printMethodCode: undefined,
            printMethodName: undefined,
            warehouses: [HAN],
          },
        ],
      },
    );
    const table = await screen.findByRole("region", { name: `${L.warehousesTitle} (2)` });
    expect(
      within(table)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Kho HCM", "Kho Hà Nội"]);
    expect(within(table).getByText(L.nonePrintsAll)).toBeInTheDocument();
  });

  it("a line no warehouse prints says 'Chưa có kho'", async () => {
    const [line] = facts.lines;
    show({}, { ...facts, lines: [{ ...line, warehouses: [] }] });
    expect(await screen.findByText(L.noWarehouse)).toBeInTheDocument();
    expect(screen.getByText(L.nonePrintsAll)).toBeInTheDocument();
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

  it("409 PRICING_REQUEST_NO_WAREHOUSE names the SKUs in the way and points to 'Trả lại Sale'", async () => {
    show({
      [`/pricing-requests/${request.id}/feasibility-confirmation`]: () => {
        throw apiError(409, "PRICING_REQUEST_NO_WAREHOUSE", undefined, "x", {
          lines: [
            { lineId: "l-1", lineNo: 1, sku: "LY-12OZ", methodCode: "FLEXO" },
            { lineId: "l-2", lineNo: 2, sku: "LY-16OZ", methodCode: "FLEXO" },
          ],
        });
      },
    });
    await userEvent.click(await screen.findByRole("button", { name: L.confirm }));
    expect(await screen.findByText(L.noWarehouseFor("LY-12OZ, LY-16OZ"))).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});
