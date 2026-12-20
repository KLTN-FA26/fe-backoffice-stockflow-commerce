import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRICING_REQUEST_PERMISSIONS, PRICING_ROUTE_PERMISSIONS } from "@/constants";
import { PRICING_REQUEST_LABELS } from "@/constants/labels-pricing-request";
import { mockApi, renderScreen } from "@/test/api-screen";

import { PricingRequestDetail } from "../components/detail/PricingRequestDetail";
import { pricingRequest } from "./fixtures";

import type { PermissionCode } from "@/lib/auth";
import type { TestRole } from "@/test/api-screen";
import type { PricingRequest } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

const A = PRICING_REQUEST_LABELS.actions;
const READ = [PRICING_REQUEST_PERMISSIONS.viewPage, PRICING_REQUEST_PERMISSIONS.read];
const EXTRA: Record<string, readonly PermissionCode[]> = {
  SALES_STAFF: [...READ, PRICING_REQUEST_PERMISSIONS.create, PRICING_REQUEST_PERMISSIONS.update],
  PRODUCTION_COORDINATOR: [
    ...READ,
    PRICING_ROUTE_PERMISSIONS.viewPage,
    PRICING_ROUTE_PERMISSIONS.read,
    PRICING_ROUTE_PERMISSIONS.update,
  ],
  ACCOUNTANT: [...READ, PRICING_ROUTE_PERMISSIONS.read],
};

function show(role: TestRole, request: PricingRequest) {
  mockApi(
    role,
    { get: { [`/pricing-requests/${request.id}`]: () => request } },
    { extra: EXTRA[role] },
  );
  return renderScreen(<PricingRequestDetail id={request.id} />, role);
}

describe("chi tiết yêu cầu xin giá — thao tác theo vai trò", () => {
  it("Sale, chờ xác nhận đáp ứng: chỉ sửa / huỷ; không thấy xưởng nào", async () => {
    show("SALES_STAFF", pricingRequest());
    // Waiting for the coordinator, revise / cancel are not this reader's step: they sit in the menu, no primary.
    await userEvent.click(await screen.findByRole("button", { name: A.more }));
    expect(await screen.findByRole("link", { name: A.revise })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: A.confirmFeasibility })).not.toBeInTheDocument();
    expect(screen.queryByText("Xưởng in")).not.toBeInTheDocument();
  });

  it("Điều phối, chờ xác nhận đáp ứng: nút xác nhận dẫn tới màn xác nhận đáp ứng", async () => {
    show("PRODUCTION_COORDINATOR", pricingRequest());
    const confirm = await screen.findByRole("link", { name: A.confirmFeasibility });
    expect(confirm).toHaveAttribute("href", "/admin/production/pricing-routes/pr-1");
    expect(screen.queryByRole("link", { name: A.revise })).not.toBeInTheDocument();
  });

  it("Kế toán, chờ giá vốn: thấy ai xác nhận và ghi chú của Điều phối; không sửa được", async () => {
    const feasibility = {
      confirmedAt: "2026-12-18T03:00:00Z",
      confirmedBy: { id: "pc", name: "Điều phối Minh" },
      note: "Kịp cả hai đợt",
    };
    show("ACCOUNTANT", pricingRequest({ status: "AWAITING_COST", feasibility }));
    await waitFor(() => expect(screen.getByText("Điều phối Minh")).toBeInTheDocument());
    expect(screen.getByText(/Ghi chú Điều phối: Kịp cả hai đợt/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: A.revise })).not.toBeInTheDocument();
  });
});
