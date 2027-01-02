/**
 * Hàng đợi Nhân viên Sale (FE-01 §3.2 bước 7, FE-02 §B6) — danh sách lượt, chi tiết lượt, chuyển duyệt kỹ thuật.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES } from "@/constants";

import { bePage, mockApi, renderScreen } from "@/test/api-screen";

import { SalesReviewDetail, SalesReviewList } from "..";
import { allowedSalesActions } from "../lifecycle";
import {
  colourText,
  forwardableInRound,
  roundStateOf,
  salesProgress,
  salesProgressText,
} from "../sales-selectors";
import { CUSTOMER, CUSTOMER_ID, PENDING_DESIGN } from "./fixtures";

import type { AxiosRequestConfig } from "axios";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { ReviewRound } from "../types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const ROUND_ID = "0r000000-0000-7000-8000-0000000000b1";
const roundUrl = `/design-sales-reviews/${ROUND_ID}`;
const forwardUrl = `${roundUrl}/forwardings`;
const D1 = "0d000000-0000-7000-8000-0000000000b1";
const D2 = "0d000000-0000-7000-8000-0000000000b2";
const D3 = "0d000000-0000-7000-8000-0000000000b3";
const D4 = "0d000000-0000-7000-8000-0000000000b4";

const PRINT = {
  methodCode: "SCREEN",
  methodName: "In lụa",
  layout: "ONE_SIDE",
  countedColours: 2,
  maxColours: 3,
  overLimitPolicy: "BLOCK",
  reviewFlags: [{ rule: "SPECIAL_INK", message: "special" }],
};
const design = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  ...PENDING_DESIGN,
  id,
  name,
  status: "SALES_REVIEW",
  print: PRINT,
  ...extra,
});

/** D1, D2 chờ Sale (version 7 / 9); D3 Sale đã chuyển; D4 khách đã rút (BE bỏ `design`). */
function round(overrides: Record<string, unknown> = {}) {
  return {
    id: ROUND_ID,
    projectId: "0p000000-0000-7000-8000-0000000000b9",
    projectName: "Bộ ly Cà phê An",
    customerId: CUSTOMER_ID,
    customerName: "Cà phê An",
    submittedBy: CUSTOMER_ID,
    submittedAt: "2026-12-14T02:00:00Z",
    imageRightsTerms: "IMAGE-RIGHTS/1",
    designs: [
      { designId: D1, design: design(D1, "Ly 12oz"), roundState: "SALES_REVIEW" },
      {
        designId: D2,
        design: design(D2, "Ly 16oz", { version: 9 }),
        roundState: "SALES_REVIEW",
      },
      {
        designId: D3,
        design: design(D3, "Ly 8oz", { status: "PENDING_REVIEW" }),
        salesOutcome: "FORWARDED",
        roundState: "PENDING_REVIEW",
      },
      { designId: D4, outcome: "WITHDRAWN", roundState: "WITHDRAWN" },
    ],
    ...overrides,
  };
}

/** Sale đã xem hết (chuyển D1, D3; trả D2; khách rút D4) nhưng vòng còn mở: Điều phối chưa quyết bản đã chuyển. */
function seenBySales() {
  const [first, second, ...rest] = round().designs;
  return round({
    designs: [
      { ...first, salesOutcome: "FORWARDED", roundState: "PENDING_REVIEW" },
      { ...second, salesOutcome: "RETURNED", roundState: "RETURNED" },
      ...rest,
    ],
  });
}

const asRound = (data: unknown) => data as ReviewRound;

describe("selector bước Sale", () => {
  it("roundStateOf: dùng roundState BE gửi; lượt cũ thì suy từ kết quả / trạng thái", () => {
    const r = asRound(round());
    expect(r.designs.map(roundStateOf)).toEqual([
      "SALES_REVIEW",
      "SALES_REVIEW",
      "PENDING_REVIEW",
      "WITHDRAWN",
    ]);
    expect(roundStateOf({ designId: D1, salesOutcome: "FORWARDED" } as never)).toBe(
      "PENDING_REVIEW",
    );
    expect(roundStateOf({ designId: D1, outcome: "RETURNED" } as never)).toBe("RETURNED");
  });

  it("salesProgress đếm chờ Sale / đã chuyển / đã rút; forwardableInRound kèm version", () => {
    const r = asRound(round());
    expect(salesProgress(r)).toEqual({
      waiting: 2,
      forwarded: 1,
      returned: 0,
      withdrawn: 1,
      decided: 2,
    });
    expect(forwardableInRound(r)).toEqual([
      { id: D1, version: 7 },
      { id: D2, version: 9 },
    ]);
  });

  it("salesProgressText: một câu, chỉ nói kết quả đã có bản nào", () => {
    const r = asRound(round());
    expect(salesProgressText(r)).toBe("2 chờ xem · 1 đã chuyển · 1 khách đã rút");
    expect(salesProgressText({ designs: r.designs.slice(0, 2) })).toBe("2 chờ xem");
    expect(salesProgressText({ designs: [] })).toBe("");
  });

  it("colourText: '2/3'; thiếu giới hạn thì chỉ số đếm; không có cách in thì '—'", () => {
    expect(colourText({ ...PRINT, confirmed: null } as never)).toBe("2/3");
    expect(colourText({ ...PRINT, maxColours: null } as never)).toBe("2");
    expect(colourText(null)).toBe("—");
  });
});

describe("allowedSalesActions (FE-01 luật 10–11) — 3 vai", () => {
  const withPerms =
    (...codes: string[]) =>
    (code: PermissionCode) =>
      codes.includes(code);
  const sales = withPerms("design-sales-reviews:APPROVE");

  it("Sale + bản chờ Sale → Chuyển duyệt, Trả lại", () => {
    expect(allowedSalesActions("SALES_REVIEW", true, sales).map((a) => a.code)).toEqual([
      "forward",
      "return",
    ]);
  });

  it("Điều phối (không có design-sales-reviews:APPROVE) → không có nút", () => {
    expect(allowedSalesActions("SALES_REVIEW", true, withPerms("design-designs:APPROVE"))).toEqual(
      [],
    );
  });

  it("bản đã chuyển / đã trả / đã rút → không có nút mutating", () => {
    for (const state of ["PENDING_REVIEW", "APPROVED", "RETURNED", "WITHDRAWN"] as const)
      expect(allowedSalesActions(state, true, sales)).toEqual([]);
  });
});

describe("Danh sách hàng đợi Sale", () => {
  it("hiện dự án, khách, còn chờ Sale / đã xử lý", async () => {
    mockApi("SALES_STAFF", { get: { "/design-sales-reviews": () => bePage([round()]) } });
    renderScreen(<SalesReviewList />, "SALES_STAFF");
    const link = await screen.findByRole("link", { name: "Bộ ly Cà phê An" });
    const row = link.closest("tr") as HTMLElement;
    expect(within(row).getByText("2 / 2")).toBeInTheDocument();
  });

  it("cột 'Chờ bao lâu': còn bản chờ Sale thì nói chờ bao lâu, Sale xem hết thì 'Đã quyết' dù vòng còn mở", async () => {
    const done = { ...seenBySales(), id: "done", projectName: "Bộ túi Cà phê An" };
    mockApi("SALES_STAFF", { get: { "/design-sales-reviews": () => bePage([round(), done]) } });
    renderScreen(<SalesReviewList />, "SALES_STAFF");
    const rowOf = async (name: string) =>
      (await screen.findByRole("link", { name })).closest("tr") as HTMLElement;
    expect(within(await rowOf("Bộ ly Cà phê An")).getByText(/^chờ \d+/)).toBeInTheDocument();
    const seen = await rowOf("Bộ túi Cà phê An");
    expect(within(seen).getByText("0 / 4")).toBeInTheDocument();
    expect(within(seen).getByText("Đã quyết")).toBeInTheDocument();
    expect(within(seen).queryByText(/^chờ \d+/)).not.toBeInTheDocument();
  });

  it("trống: 'Không có lượt chờ'", async () => {
    mockApi("SALES_MANAGER", { get: { "/design-sales-reviews": () => bePage([]) } });
    renderScreen(<SalesReviewList />, "SALES_MANAGER");
    expect(await screen.findByText("Không có lượt chờ")).toBeInTheDocument();
  });

  it("?status=WAITING gửi đúng status cho BE", async () => {
    const api = mockApi("SALES_STAFF", { get: { "/design-sales-reviews": () => bePage([]) } });
    renderScreen(<SalesReviewList />, "SALES_STAFF", "?status=WAITING");
    await screen.findByText("Không có lượt chờ");
    const call = api.get.mock.calls.find(([url]) => url === "/design-sales-reviews");
    expect((call?.[1] as AxiosRequestConfig | undefined)?.params).toMatchObject({
      status: "WAITING",
    });
  });

  it("Điều phối sản xuất không có quyền → không gọi API hàng đợi Sale", async () => {
    const api = mockApi("PRODUCTION_COORDINATOR");
    renderScreen(<SalesReviewList />, "PRODUCTION_COORDINATOR");
    await waitFor(() => expect(screen.queryByText("Không có lượt chờ")).not.toBeInTheDocument());
    expect(api.get.mock.calls.some(([url]) => url === "/design-sales-reviews")).toBe(false);
  });
});

function openDetail(post: Record<string, () => unknown> = {}, data: unknown = round()) {
  const api = mockApi("SALES_STAFF", {
    get: { [roundUrl]: () => data, [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER },
    post,
  });
  renderScreen(<SalesReviewDetail roundId={ROUND_ID} />, "SALES_STAFF");
  return api;
}
const panel = () => screen.findByRole("region", { name: "Thiết kế trong vòng" });
const rowWith = (scope: HTMLElement, text: string) =>
  within(scope).getByText(text).closest("tr") as HTMLElement;

describe("Chi tiết lượt của Sale", () => {
  it("hiện cách in, '2/3', cờ cần soát, vị trí trong lượt; bản khách đã rút không có thao tác", async () => {
    openDetail();
    const designs = await panel();
    const first = rowWith(designs, "Ly 12oz");
    expect(within(first).getByText("In lụa")).toBeInTheDocument();
    expect(within(first).getByText("2/3")).toBeInTheDocument();
    expect(within(first).getByText("Chờ Sale xem")).toBeInTheDocument();
    const withdrawn = rowWith(designs, "Khách đã rút");
    expect(within(withdrawn).queryByRole("button")).not.toBeInTheDocument();
    // The commitment is said in words; the version of its wording is there for whoever looks it up
    expect(screen.queryByText(/IMAGE-RIGHTS/)).not.toBeInTheDocument();
    expect(screen.getByText("Khách đã cam kết có quyền dùng hình ảnh")).toHaveAttribute(
      "title",
      "Bản cam kết IMAGE-RIGHTS/1",
    );
  });

  it("đầu trang nói khách, lúc gửi và đã chờ bao lâu; tiến độ là một câu ở đầu bảng", async () => {
    openDetail();
    expect(
      within(await panel()).getByText("2 chờ xem · 1 đã chuyển · 1 khách đã rút"),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Cà phê An" })).toHaveAttribute(
      "href",
      `/admin/customers/${CUSTOMER_ID}`,
    );
    expect(screen.getByText(/^Khách gửi 14\/12\/2026 09:00 · chờ \d+ (ngày|giờ)$/)).toBeVisible();
  });

  it("lượt đã đóng: không còn nói đã chờ bao lâu; lượt cũ không ghi cam kết thì không có dòng đó", async () => {
    openDetail({}, round({ closedAt: "2026-12-15T02:00:00Z", imageRightsTerms: null }));
    await panel();
    expect(screen.getByText("Khách gửi 14/12/2026 09:00")).toBeVisible();
    expect(screen.queryByText(/cam kết/i)).not.toBeInTheDocument();
  });

  it("Sale đã xem hết mà vòng còn mở: 'Đã quyết', không còn 'chờ …', không còn nút 'Chuyển tất cả'", async () => {
    openDetail({}, seenBySales());
    await panel();
    expect(screen.getByText("Đã quyết")).toBeVisible();
    expect(screen.queryByText("Đang chờ")).not.toBeInTheDocument();
    expect(screen.getByText("Khách gửi 14/12/2026 09:00")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Chuyển tất cả/ })).not.toBeInTheDocument();
  });

  it("reaches the customer's conversation from the round, and shows no link when there is none", async () => {
    const chats = (rows: unknown[]) =>
      mockApi("SALES_STAFF", {
        get: {
          [roundUrl]: () => round(),
          [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
          "/chat/conversations": () => bePage(rows),
        },
      });
    const asked = (api: ReturnType<typeof chats>) =>
      api.get.mock.calls.find(([url]) => url === "/chat/conversations");
    const withChat = chats([{ id: "cv-1" }]);
    const view = renderScreen(<SalesReviewDetail roundId={ROUND_ID} />, "SALES_STAFF");
    expect(await screen.findByRole("link", { name: "Mở chat" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.chat.detail("cv-1"),
    );
    const lookup = asked(withChat)?.[1] as { params: URLSearchParams };
    expect(lookup.params.get("customerId")).toBe(CUSTOMER_ID);
    view.unmount();
    const without = chats([]);
    renderScreen(<SalesReviewDetail roundId={ROUND_ID} />, "SALES_STAFF");
    await panel();
    await waitFor(() => expect(asked(without)).toBeDefined());
    expect(screen.queryByRole("link", { name: "Mở chat" })).not.toBeInTheDocument();
  });

  it("Chuyển tất cả gửi {designs:[{id,version}]} chỉ của bản còn chờ Sale", async () => {
    const api = openDetail({
      [forwardUrl]: () => ({
        outcomes: [
          { designId: D1, outcome: "FORWARDED" },
          { designId: D2, outcome: "FORWARDED" },
        ],
        round: round(),
      }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Chuyển tất cả (2)" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(forwardUrl, {
        designs: [
          { id: D1, version: 7 },
          { id: D2, version: 9 },
        ],
      }),
    );
    expect(await screen.findByRole("region", { name: "Kết quả chuyển duyệt" })).toBeInTheDocument();
  });

  it("một bản file đã cũ → dòng đó báo lý do tiếng Việt, bản kia vẫn chuyển", async () => {
    openDetail({
      [forwardUrl]: () => ({
        outcomes: [
          { designId: D1, outcome: "FORWARDED" },
          {
            designId: D2,
            outcome: "NOT_FORWARDED",
            errorCode: "DESIGN_FILES_OUTDATED",
            message: "Files are stale",
          },
        ],
        round: round(),
      }),
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Chuyển tất cả (2)" }));
    const result = await screen.findByRole("region", { name: "Kết quả chuyển duyệt" });
    expect(within(rowWith(result, "Ly 12oz")).getByText("Đã chuyển")).toBeInTheDocument();
    expect(
      within(rowWith(result, "Ly 16oz")).getByText(/File đã cũ so với tài liệu hoặc luật in/),
    ).toBeInTheDocument();
  });

  it("Chuyển duyệt một bản từ menu '⋯' gửi đúng bản đó", async () => {
    const api = openDetail({
      [forwardUrl]: () => ({ outcomes: [{ designId: D2, outcome: "FORWARDED" }], round: round() }),
    });
    const user = userEvent.setup();
    const designs = await panel();
    await user.click(within(rowWith(designs, "Ly 16oz")).getByRole("button", { name: /Thao tác/ }));
    await user.click(await screen.findByRole("button", { name: "Chuyển duyệt" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(forwardUrl, { designs: [{ id: D2, version: 9 }] }),
    );
  });
});
