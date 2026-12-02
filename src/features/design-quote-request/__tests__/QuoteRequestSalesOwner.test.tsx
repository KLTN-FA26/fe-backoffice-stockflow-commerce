import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";
import { SALES_OWNER_MANAGE as MANAGE, SALES_OWNER_READ as READ } from "@/test/sales-owner-screen";
import "@/test/jsdom-popover";

import { ProjectQuoteRequestList } from "..";
import { quoteRequestActions } from "../lifecycle";

import type { PermissionCode } from "@/lib/auth";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const REQUEST_ID = "0q000000-0000-7000-8000-000000000002";
const CUSTOMER_ID = "0c000000-0000-7000-8000-000000000009";
const OWNER_URL = `/customers/${CUSTOMER_ID}/sales-owner`;
const OTHER_NAME = "Trần Văn Sales";
const BLOCKED = `Khách này do ${OTHER_NAME} phụ trách. Nhờ ${OTHER_NAME} hoặc Sales Manager.`;
const LIST = "/design-project-quote-requests";
const CREATE = "Lập báo giá — Bộ ly Tết";

const projectRequest = {
  id: REQUEST_ID,
  projectId: "0p000000-0000-7000-8000-000000000001",
  projectName: "Bộ ly Tết",
  customerId: CUSTOMER_ID,
  customerName: "Cửa hàng Trà Sen",
  requestedBy: CUSTOMER_ID,
  requestedAt: "2026-11-19T03:00:00Z",
  status: "OPEN",
  lines: [
    {
      designId: "0d000000-0000-7000-8000-000000000001",
      designName: "Ly A",
      designStatus: "APPROVED",
      customerSku: "TRASEN-CUP-01",
      cartons: 10,
    },
  ],
};
const owned = (salesOwnerId: string, extra: Record<string, unknown> = {}) => ({
  customerId: CUSTOMER_ID,
  salesOwnerId,
  salesOwnerName: OTHER_NAME,
  active: true,
  state: "ASSIGNED",
  ...extra,
});

function renderBox(
  ownerRoute: () => unknown,
  extra: readonly PermissionCode[] = [READ],
  post: Record<string, () => unknown> = {},
) {
  const api = mockApi(
    "SALES_STAFF",
    { get: { [LIST]: () => bePage([projectRequest]), [OWNER_URL]: ownerRoute }, post },
    { extra },
  );
  renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
  return api;
}

describe("Hộp yêu cầu báo giá — Sale phụ trách khách (KE-HOACH BR-S12, §10.2)", () => {
  it("§10.2: the row shows who owns the customer", async () => {
    renderBox(() => owned("someone"));
    expect(await screen.findByText(`Sale phụ trách: ${OTHER_NAME}`)).toBeInTheDocument();
  });

  it("BR-S12: an owned customer of another Sales → no 'Lập báo giá' button on the row; the menu item is off with the reason", async () => {
    renderBox(() => owned("someone"));
    await screen.findByText(`Sale phụ trách: ${OTHER_NAME}`);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: CREATE })).not.toBeInTheDocument(),
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Thao tác khác — Bộ ly Tết" }));
    const menu = await screen.findByRole("dialog");
    expect(within(menu).getByRole("button", { name: /^Lập báo giá/ })).toBeDisabled();
    expect(within(menu).getByText(BLOCKED)).toBeInTheDocument();
  });

  it("BR-S12: the owner creates the quote from the row", async () => {
    renderBox(() => owned("u-test"));
    expect(await screen.findByRole("button", { name: CREATE })).toBeEnabled();
  });

  it("BR-S07: the active cover creates the quote", async () => {
    renderBox(() =>
      owned("someone", { cover: { userId: "u-test", name: "Test", until: "2099-12-05" } }),
    );
    await screen.findByText(/Sale phụ trách: /);
    expect(await screen.findByRole("button", { name: CREATE })).toBeEnabled();
  });

  it("BR-S12: a Sales Manager creates the quote for any customer", async () => {
    renderBox(() => owned("someone"), [READ, MANAGE]);
    await screen.findByText(`Sale phụ trách: ${OTHER_NAME}`);
    expect(await screen.findByRole("button", { name: CREATE })).toBeEnabled();
  });

  it("BR-S12: an unowned customer → any Sales creates the quote", async () => {
    renderBox(() => ({ customerId: CUSTOMER_ID, state: "UNASSIGNED" }));
    expect(await screen.findByText("Chưa có Sale phụ trách")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: CREATE })).toBeEnabled();
  });

  it("fallback: owner endpoint missing → the box works as before", async () => {
    renderBox(() => {
      throw apiError(404, "NOT_FOUND");
    });
    expect(await screen.findByRole("button", { name: CREATE })).toBeEnabled();
    expect(screen.queryByText(/Sale phụ trách/)).not.toBeInTheDocument();
  });

  it("BR-S12: BE 409 CUSTOMER_OWNED_BY_OTHER_SALES on 'Lập báo giá' → the Vietnamese sentence", async () => {
    const toastError = vi.spyOn(toast, "error");
    renderBox(
      () => {
        throw apiError(404, "NOT_FOUND");
      },
      [READ],
      {
        [`${LIST}/${REQUEST_ID}/quote`]: () => {
          throw apiError(409, "CUSTOMER_OWNED_BY_OTHER_SALES", undefined, "x", {
            salesOwnerName: OTHER_NAME,
          });
        },
      },
    );
    await userEvent.click(await screen.findByRole("button", { name: CREATE }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(BLOCKED));
    expect(push).not.toHaveBeenCalled();
  });

  it("BR-S12 (pure rule): the owner reason wins over the design reasons", () => {
    const can = () => true;
    const create = quoteRequestActions(
      projectRequest as Parameters<typeof quoteRequestActions>[0],
      can,
      BLOCKED,
    ).find((action) => action.id === "create-quote");
    expect(create).toMatchObject({ enabled: false, hint: BLOCKED });
  });
});
