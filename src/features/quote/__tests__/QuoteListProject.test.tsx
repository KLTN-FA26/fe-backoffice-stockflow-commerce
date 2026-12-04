/**
 * The quote list's design project (flow audit 2026-12-03 §2): a "Dự án" column (legacy quotes labelled so) and a project
 * filter in the "Bộ lọc" panel sent to the BE as `projectId` / `legacy=true`, with the tab counts.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QuoteList } from "..";
import { CUSTOMER, CUSTOMER_ID, QUOTE_ROW } from "../__fixtures__/quote-ds02";
import { PROJECT_ID, PROJECT_NAME, projectRoutes } from "./project-picker";
import { bePage, mockApi, renderScreen } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const ROWS = [
  { ...QUOTE_ROW, projectId: PROJECT_ID, projectName: PROJECT_NAME, noProject: false },
  { ...QUOTE_ROW, id: "q-2", quoteNumber: "QT-20261120-9002", noProject: true },
];

function setup(search = "") {
  const lists: URLSearchParams[] = [];
  const counts: URLSearchParams[] = [];
  const projects = projectRoutes();
  mockApi("SALES_MANAGER", {
    get: {
      ...projects,
      // The list sends URLSearchParams; the project lookup of a customer reads `/quotes` with a plain object.
      "/quotes": (params) => {
        if (params instanceof URLSearchParams) lists.push(params);
        return bePage(ROWS);
      },
      "/quotes/status-counts": (params) => {
        counts.push(params as URLSearchParams);
        return { total: 2, byStatus: { CONVERTED: 2 }, priceReviewPending: 0 };
      },
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
    },
  });
  renderScreen(<QuoteList />, "SALES_MANAGER", search);
  return { lists, counts };
}

async function openProjectFilter() {
  await userEvent.click(screen.getByRole("button", { name: /^Bộ lọc/ }));
  return screen.findByRole("region", { name: "Dự án" });
}

describe("Danh sách báo giá — dự án thiết kế", () => {
  it("cột 'Dự án': tên dự án, báo giá cũ ghi 'Báo giá cũ (không dự án)'", async () => {
    setup();
    await screen.findByText("QT-20261120-9002");
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toContain("Dự án");
    expect(screen.getByText(PROJECT_NAME)).toBeInTheDocument();
    expect(screen.getByText("Báo giá cũ (không dự án)")).toBeInTheDocument();
  });

  it("lọc 'Chỉ báo giá cũ' gửi legacy=true cho danh sách và số đếm", async () => {
    const { lists, counts } = setup();
    await screen.findByText("QT-20261120-9002");
    const panel = await openProjectFilter();
    // No customer chosen: only the legacy choice, projects need a customer.
    const legacy = within(panel).getByRole("option", { name: /Chỉ báo giá cũ/ });
    await userEvent.click(legacy);
    await waitFor(() => expect(lists.at(-1)?.get("legacy")).toBe("true"));
    await waitFor(() => expect(counts.at(-1)?.get("legacy")).toBe("true"));
  });

  it("đã lọc khách: chọn dự án của khách gửi projectId", async () => {
    const { lists } = setup(`?customerId=${CUSTOMER_ID}`);
    await screen.findByText("QT-20261120-9002");
    const panel = await openProjectFilter();
    await userEvent.click(await within(panel).findByRole("option", { name: PROJECT_NAME }));
    await waitFor(() => expect(lists.at(-1)?.get("projectId")).toBe(PROJECT_ID));
    expect(lists.at(-1)?.get("customerId")).toBe(CUSTOMER_ID);
  });
});
