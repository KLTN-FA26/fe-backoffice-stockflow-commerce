/** Rà UI WF-02 2026-11-27 (bo-01 … bo-05): "Đã chờ", nút "Chốt yêu cầu" trên dòng, link tên dự án, header không UUID. */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { ProjectQuoteRequestDetail, ProjectQuoteRequestList } from "..";
import { waitingOf } from "../selectors";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/admin/design-project-quote-requests",
}));

const NOW = new Date("2026-11-22T03:00:00Z");
const REQUEST_ID = "0q000000-0000-7000-8000-000000000003";
const CUSTOMER_ID = "0c000000-0000-7000-8000-000000000009";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const projectRequest = (overrides: Record<string, unknown> = {}) => ({
  id: REQUEST_ID,
  projectId: "0p000000-0000-7000-8000-000000000003",
  projectName: "Bộ ly Tết",
  customerId: CUSTOMER_ID,
  customerName: "Cửa hàng Trà Sen",
  requestedBy: CUSTOMER_ID,
  requestedAt: "2026-11-21T22:00:00Z",
  status: "OPEN",
  approvedCount: 1,
  lineCount: 1,
  lines: [
    {
      designId: "0d000000-0000-7000-8000-000000000004",
      designName: "Ly A",
      designStatus: "APPROVED",
      customerSku: "TRASEN-CUP-01",
      cartons: 10,
    },
  ],
  ...overrides,
});

describe("waitingOf", () => {
  it("counts from the request time and grows amber after a day, red after three", () => {
    const at = (iso: string) => waitingOf({ status: "OPEN", requestedAt: iso }, NOW);
    expect(at("2026-11-22T02:59:30Z")).toEqual({ label: "Vừa gửi", level: "normal" });
    expect(at("2026-11-22T00:00:00Z")).toEqual({ label: "Đã chờ 3 giờ", level: "normal" });
    expect(at("2026-11-20T03:00:00Z")).toEqual({ label: "Đã chờ 2 ngày", level: "warn" });
    expect(at("2026-11-19T03:00:00Z")).toEqual({ label: "Đã chờ 3 ngày", level: "long" });
  });

  it("a closed request is not waiting", () => {
    expect(waitingOf({ status: "CLOSED", requestedAt: "2026-11-01T00:00:00Z" }, NOW)).toBeNull();
  });
});

describe("Hộp yêu cầu báo giá — bố cục 1440px", () => {
  it("shows how long an open request has waited, and 'Chốt yêu cầu' on the row", async () => {
    const name = "Bộ ly Tết in logo — bản dài để thử cắt chữ";
    mockApi("SALES_STAFF", {
      get: {
        "/design-project-quote-requests": () =>
          bePage([projectRequest({ projectName: name, requestedAt: "2026-11-19T03:00:00Z" })]),
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const waited = await screen.findByText("Đã chờ 3 ngày");
    expect(waited.className).toContain("text-danger");
    expect(screen.getByRole("button", { name: `Chốt yêu cầu — ${name}` })).toBeEnabled();
  });

  it("the project name links to the request page", async () => {
    mockApi("SALES_STAFF", {
      get: { "/design-project-quote-requests": () => bePage([projectRequest()]) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const link = await screen.findByRole("link", { name: "Bộ ly Tết" });
    expect(link.getAttribute("href")).toContain(REQUEST_ID);
    expect(screen.getByText("Đã chờ 5 giờ")).toBeInTheDocument();
  });

  it("project request page: no raw id in the header, 'Chốt yêu cầu' is the main button", async () => {
    mockApi("SALES_STAFF", {
      get: {
        "/design-project-quote-requests": () => bePage([projectRequest()]),
        "/designs/0d000000-0000-7000-8000-000000000004": () => ({
          id: "0d000000-0000-7000-8000-000000000004",
          name: "Ly A",
        }),
      },
    });
    renderScreen(
      <ProjectQuoteRequestDetail requestId={REQUEST_ID} />,
      "SALES_STAFF",
      `?customer=${CUSTOMER_ID}`,
    );
    expect(await screen.findByRole("heading", { name: "Bộ ly Tết" })).toBeInTheDocument();
    expect(screen.queryByText(/0q000000/)).toBeNull();
    // Once, in the header: the frame does not say when the customer sent it again
    expect(screen.getByText(/^22\/11\/2026 \d{2}:\d{2}$/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chốt yêu cầu" })).toBeEnabled();
    expect(await screen.findByText("Chưa có ảnh xem trước")).toBeInTheDocument();
  });

  it("project request page: the other actions wait in one menu, with one way into the chat", async () => {
    mockApi("SALES_STAFF", {
      get: {
        "/design-project-quote-requests": () =>
          bePage([
            projectRequest({
              approvedCount: 0,
              lines: [
                {
                  designId: "0d000000-0000-7000-8000-000000000004",
                  designName: "Ly A",
                  designStatus: "PENDING_REVIEW",
                  customerSku: null,
                  cartons: 10,
                },
              ],
            }),
          ]),
        "/designs/0d000000-0000-7000-8000-000000000004": () => ({
          id: "0d000000-0000-7000-8000-000000000004",
          name: "Ly A",
        }),
      },
    });
    const user = userEvent.setup();
    renderScreen(
      <ProjectQuoteRequestDetail requestId={REQUEST_ID} />,
      "SALES_STAFF",
      `?customer=${CUSTOMER_ID}`,
    );
    await user.click(await screen.findByRole("button", { name: "Thao tác khác" }));
    // Một việc chat duy nhất trong menu: chat của dự án
    expect(screen.getAllByRole("button", { name: "Mở chat" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Mở chat" })).toBeEnabled();
    // Not every design is approved: the main action stays readable in the menu, with the reason under it.
    expect(screen.getByRole("button", { name: /^Chốt yêu cầu\s*Chưa duyệt$/ })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Đóng" }));
    expect(await screen.findByRole("dialog", { name: "Đóng yêu cầu báo giá?" })).toBeVisible();
  });
});
