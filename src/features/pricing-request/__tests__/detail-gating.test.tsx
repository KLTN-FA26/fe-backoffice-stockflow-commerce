import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PRICING_REQUEST_PERMISSIONS,
  PRICING_ROUTE_PERMISSIONS,
  ROUTE_CHANGE_PERMISSIONS,
} from "@/constants";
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
    ROUTE_CHANGE_PERMISSIONS.create,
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
  it("Sale, chờ chọn xưởng: chỉ sửa / huỷ; không thấy cột xưởng in", async () => {
    show("SALES_STAFF", pricingRequest());
    expect(await screen.findByRole("link", { name: A.revise })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: A.lockRoute })).not.toBeInTheDocument();
    expect(screen.queryByText("Xưởng in")).not.toBeInTheDocument();
  });

  it("Điều phối, chờ chọn xưởng: khoá phương án dẫn tới màn chọn xưởng & kho", async () => {
    show("PRODUCTION_COORDINATOR", pricingRequest());
    const lock = await screen.findByRole("link", { name: A.lockRoute });
    expect(lock).toHaveAttribute("href", "/admin/production/pricing-routes/pr-1");
    expect(screen.queryByRole("link", { name: A.revise })).not.toBeInTheDocument();
  });

  it("Kế toán, chờ giá vốn: nhập giá vốn mở màn của Kế toán; thấy xưởng in", async () => {
    const route = {
      routeNo: 1,
      cause: "INITIAL" as const,
      warehouse: { id: "w", code: "HCM", name: "Kho HCM", address: null },
      productionNote: null,
      lines: [
        {
          lineId: "l-1",
          sku: "LY-12OZ",
          producer: { id: "p", code: "P", name: "Xưởng An Phát", address: null },
        },
      ],
      lockedBy: { id: "pc", name: "PC" },
      lockedAt: "2026-12-18T03:00:00Z",
    };
    show("ACCOUNTANT", pricingRequest({ status: "AWAITING_COST", route }));
    await waitFor(() => expect(screen.getByText("Xưởng An Phát")).toBeInTheDocument());
    expect(screen.queryByRole("link", { name: A.revise })).not.toBeInTheDocument();
  });
});
