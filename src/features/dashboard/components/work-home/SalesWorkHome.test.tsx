/**
 * Trang việc của Sale đọc thêm `GET /sales/work-home` (HOP-DONG-API-A §3): tuổi của mục chờ lâu nhất trên hàng, hàng
 * "Báo giá chưa trả lời" (số quá mốc nhắc là việc của Sale), khối "Yêu cầu xin giá đang chờ" (dòng, rỗng, lỗi + thử lại).
 */
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";
import { PRICING_WAITS_LABELS } from "@/constants/labels-sales-work-home";

import { dashboardPermissions, renderDashboard, signInDashboardActor } from "../../test-support";
import { workRowAges } from "../../work-home-ages";
import { WORK_QUICK_LINKS } from "../../work-quick-links";
import { workQueueCards } from "../../work-queues";
import { WorkHome } from "./WorkHome";

import type { PermissionCode } from "@/lib/auth";
import type { SalesWorkHome } from "../../types";
import type { WorkHomeProfile } from "../../work-queues";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => signInDashboardActor());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const ok = (data: unknown) => HttpResponse.json({ success: true, data });
const page = (totalElements: number) => ({
  items: [],
  page: 0,
  size: 1,
  totalElements,
  totalPages: totalElements,
  hasNext: false,
  hasPrevious: false,
});

const HOME: SalesWorkHome = {
  asOf: "2026-12-21T03:00:00Z",
  unansweredQuotes: {
    count: 4,
    oldestSentAt: "2026-12-15T02:10:00Z",
    oldestAgeDays: 6,
    followUpAfterDays: 3,
    pastFollowUp: 2,
    pastSecondFollowUp: 1,
  },
  pricingRequests: [
    {
      pricingRequestId: "pr-1",
      requestNumber: "YCG-261221-0004",
      revisionNo: 1,
      customerId: "c-1",
      customerName: "Công ty Bao Bì B",
      customerCode: "KH-0012",
      step: "COSTING",
      holderRole: "ACCOUNTANT",
      assigneeUserId: null,
      assigneeName: null,
      waitingSince: "2026-12-20T07:30:00Z",
      dueAt: "2026-12-21T07:30:00Z",
      overdue: false,
    },
    {
      pricingRequestId: "pr-2",
      requestNumber: "YCG-261219-0002",
      revisionNo: 2,
      customerId: "c-2",
      customerName: "Công ty Ly C",
      customerCode: null,
      step: "ROUTING",
      holderRole: "PRODUCTION_COORDINATOR",
      assigneeUserId: "u-9",
      assigneeName: "Trần Điều Phối",
      waitingSince: "2026-12-19T01:00:00Z",
      dueAt: "2026-12-20T01:00:00Z",
      overdue: true,
    },
  ],
  pricingRequestCount: 2,
  pricingRequestsTruncated: false,
  queues: [
    { key: "quote-changes-requested", count: 1, oldestSince: "2026-12-18T03:00:00Z" },
    { key: "quote-accepted", count: 0, oldestSince: null },
    { key: "contract-awaiting-customer", count: 2, oldestSince: "2026-12-20T22:00:00Z" },
  ],
};

const rowsOf = (profile: WorkHomeProfile) =>
  workQueueCards(profile, "2026-12-21").flatMap((card) => card.rows);
const codesOf = (profile: WorkHomeProfile): PermissionCode[] => [
  ...new Set([
    ...rowsOf(profile).flatMap((row) => row.permissions),
    ...WORK_QUICK_LINKS[profile].flatMap((link) => link.permissions),
  ]),
];

/** Mọi lệnh đếm trả `count`; work-home trả `home` (hoặc lỗi). Ghi lại các lần gọi work-home. */
function serve(home: SalesWorkHome | "error", count = 2) {
  const calls: URL[] = [];
  server.use(
    http.get(/\/api\/backend\/(?!identity\/).*/, ({ request }) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith("/sales/work-home")) {
        calls.push(url);
        return home === "error"
          ? HttpResponse.json({ success: false, error: { code: "INTERNAL" } }, { status: 500 })
          : ok(home);
      }
      if (url.pathname.endsWith("/delivery-failures/count")) return ok({ count });
      if (url.pathname.endsWith("/shortfall-cards"))
        return ok(Array.from({ length: count }, () => ({})));
      if (url.pathname.endsWith("/production-progress"))
        return ok({ rows: page(count), orderCount: count });
      return ok(page(count));
    }),
  );
  return calls;
}

const rowLink = (label: string) => screen.findByRole("link", { name: new RegExp(`^${label}, `) });

describe("thời gian chờ trên hàng việc (selector)", () => {
  it("tuổi theo `asOf` của BE; hàng trống không có tuổi; chỉ hàng báo giá chưa trả lời có hạn", () => {
    const ages = workRowAges(HOME);
    expect(ages["quote-changes-requested"]).toEqual({ text: "3 ngày", late: 0 });
    expect(ages["contract-awaiting-customer"]).toEqual({ text: "5 giờ", late: 0 });
    expect(ages["quote-accepted"]).toBeUndefined();
    expect(ages["quote-unanswered"]).toEqual({ text: "6 ngày", late: 2, deadlineDays: 3 });
  });

  it("chưa quá mốc nhắc → không tô quá hạn", () => {
    const ages = workRowAges({
      ...HOME,
      unansweredQuotes: {
        ...HOME.unansweredQuotes,
        oldestSentAt: "2026-12-20T03:00:00Z",
        pastFollowUp: 0,
      },
    });
    expect(ages["quote-unanswered"]).toMatchObject({ text: "1 ngày", late: 0 });
  });
});

describe("trang việc của Sale", () => {
  it("hàng có tuổi hiện '3 ngày' / '5 giờ', tên truy cập nói 'chờ lâu nhất'", async () => {
    server.use(dashboardPermissions(codesOf("sales")));
    serve(HOME);
    renderDashboard(<WorkHome profile="sales" />);
    const changes = await rowLink("Báo giá khách yêu cầu sửa");
    await waitFor(() => expect(within(changes).getByText("3 ngày")).toBeInTheDocument());
    expect(changes).toHaveAccessibleName(/chờ lâu nhất 3 ngày/);
    const contract = await rowLink("Hợp đồng chờ khách ký");
    expect(within(contract).getByText("5 giờ")).toBeInTheDocument();
    // Hàng không có trong `queues` (vd hội thoại) không có tuổi đoán
    const chat = await rowLink("Hội thoại khách chờ bạn trả lời");
    expect(chat).not.toHaveAccessibleName(/chờ lâu nhất/);
  });

  it("'Báo giá chưa trả lời': link danh sách SENT của khách mình; nói mấy báo giá đã quá mốc nhắc + tuổi", async () => {
    server.use(dashboardPermissions(codesOf("sales")));
    serve(HOME, 4);
    renderDashboard(<WorkHome profile="sales" />);
    const unanswered = await rowLink("Báo giá chưa trả lời");
    expect(unanswered).toHaveAttribute("href", "/admin/quotes?status=SENT&responsibleToMe=true");
    await waitFor(() => expect(within(unanswered).getByText("6 ngày")).toBeInTheDocument());
    expect(within(unanswered).getByText("2 quá hạn")).toBeInTheDocument();
    expect(unanswered).toHaveAccessibleName(/, 4, 2 quá hạn, chờ lâu nhất 6 ngày/);
  });

  it("dòng đầu trang và thẻ cộng cùng một số: báo giá quá mốc nhắc là việc của Sale, không còn là 'chờ người khác'", async () => {
    server.use(dashboardPermissions(["sales-quotes:READ"]));
    serve(HOME, 4);
    renderDashboard(<WorkHome profile="sales" />);
    // Ba hàng của Sale × 4, cộng 2 trong 4 báo giá chưa trả lời đã quá mốc nhắc
    expect(await screen.findByText("14 việc")).toBeInTheDocument();
    expect(screen.getByText("2 quá hạn", { selector: "span:not([aria-hidden])" })).toHaveClass(
      "text-danger",
    );
    expect(screen.getByText("2 đang chờ người khác")).toBeInTheDocument();
    const quotes = screen.getByRole("region", { name: L.areas.quotes });
    expect(within(quotes).getByText(L.areaTotal("14"))).toBeInTheDocument();
  });

  it("chưa biết bao nhiêu báo giá quá mốc nhắc thì nói đang đếm, không đưa một tổng rồi đổi", async () => {
    server.use(dashboardPermissions(["sales-quotes:READ"]));
    serve(HOME, 4);
    let answer = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.get(/\/api\/backend\/sales\/work-home/, async () => {
        await held;
        return ok(HOME);
      }),
    );
    renderDashboard(<WorkHome profile="sales" />);
    await screen.findByRole("link", { name: /^Báo giá khách đã chấp nhận.*, 4/ });
    expect(screen.getByText(L.summary.counting)).toBeInTheDocument();
    answer();
    expect(await screen.findByText("14 việc")).toBeInTheDocument();
  });

  it("work-home lỗi: hàng vẫn đủ số, không tuổi; khối yêu cầu báo lỗi và thử lại được", async () => {
    server.use(dashboardPermissions(codesOf("sales")));
    const calls = serve("error");
    renderDashboard(<WorkHome profile="sales" />);
    const changes = await rowLink("Báo giá khách yêu cầu sửa");
    await waitFor(() => expect(changes).toHaveAccessibleName(/, 2/));
    expect(await screen.findByRole("alert")).toHaveTextContent(PRICING_WAITS_LABELS.error);
    expect(changes).not.toHaveAccessibleName(/chờ lâu nhất/);
    serve(HOME);
    await userEvent.click(screen.getByRole("button", { name: PRICING_WAITS_LABELS.retry }));
    expect(await screen.findByText("YCG-261221-0004")).toBeInTheDocument();
    expect(calls.length).toBeGreaterThanOrEqual(1);
  });
});

describe("khối 'Yêu cầu xin giá đang chờ'", () => {
  it("mỗi dòng: số, khách, vai trò đang giữ (và tên khi có), hạn, cờ quá hạn; mở trang yêu cầu", async () => {
    server.use(dashboardPermissions(codesOf("sales")));
    serve(HOME);
    renderDashboard(<WorkHome profile="sales" />);
    const block = await screen.findByRole("region", { name: PRICING_WAITS_LABELS.title });
    const first = await within(block).findByRole("link", { name: "Mở yêu cầu YCG-261221-0004" });
    expect(first).toHaveAttribute("href", "/admin/sales/pricing-requests/pr-1");
    const rows = within(block).getAllByRole("row");
    const costing = rows.find((row) => row.textContent?.includes("YCG-261221-0004"));
    const routing = rows.find((row) => row.textContent?.includes("YCG-261219-0002/2"));
    expect(costing).toHaveTextContent("Kế toán");
    expect(costing).toHaveTextContent("Trong hạn");
    expect(routing).toHaveTextContent("Điều phối sản xuất");
    expect(routing).toHaveTextContent("Trần Điều Phối");
    expect(routing).toHaveTextContent("Quá hạn");
    expect(within(block).getByText(PRICING_WAITS_LABELS.count(2))).toBeInTheDocument();
  });

  it("không có yêu cầu đang chờ → thông báo rỗng trong thân bảng", async () => {
    server.use(dashboardPermissions(codesOf("sales")));
    serve({ ...HOME, pricingRequests: [], pricingRequestCount: 0 });
    renderDashboard(<WorkHome profile="sales" />);
    const block = await screen.findByRole("region", { name: PRICING_WAITS_LABELS.title });
    expect(await within(block).findByText(PRICING_WAITS_LABELS.empty)).toBeInTheDocument();
  });

  it("quá 50 yêu cầu → ghi rõ đang hiện bao nhiêu", async () => {
    server.use(dashboardPermissions(codesOf("sales")));
    serve({ ...HOME, pricingRequestCount: 63, pricingRequestsTruncated: true });
    renderDashboard(<WorkHome profile="sales" />);
    expect(await screen.findByText(PRICING_WAITS_LABELS.truncated(2, 63))).toBeInTheDocument();
  });

  it("hồ sơ khác (Kế toán) không gọi work-home của Sale, không có khối", async () => {
    server.use(dashboardPermissions(codesOf("finance")));
    const calls = serve(HOME);
    renderDashboard(<WorkHome profile="finance" />);
    await screen.findAllByRole("link");
    expect(screen.queryByRole("region", { name: PRICING_WAITS_LABELS.title })).toBeNull();
    expect(calls).toHaveLength(0);
  });
});
