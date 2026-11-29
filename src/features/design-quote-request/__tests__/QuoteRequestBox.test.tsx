import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { apiError, bePage, mockApi, renderScreen, ROLE_PERMISSIONS } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { DesignQuoteRequestList, ProjectQuoteRequestList } from "..";
import { quoteRequestActions } from "../lifecycle";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

const REQUEST_ID = "0q000000-0000-7000-8000-000000000001";
const DESIGN_ID = "0d000000-0000-7000-8000-000000000001";
const PROJECT_ID = "0p000000-0000-7000-8000-000000000001";
const CUSTOMER_ID = "0c000000-0000-7000-8000-000000000009";
const CONVERSATION_ID = "0v000000-0000-7000-8000-000000000001";
const QUOTE_ID = "0z000000-0000-7000-8000-000000000001";
const PROJECT_REQUEST_ID = "0q000000-0000-7000-8000-000000000002";

/** Yêu cầu của túi giấy 50 thùng; trường null đã bị BE bỏ. */
function request(overrides: Record<string, unknown> = {}) {
  return {
    id: REQUEST_ID,
    designId: DESIGN_ID,
    designName: "Túi giấy kraft",
    designStatus: "APPROVED",
    customerId: CUSTOMER_ID,
    customerName: "Cửa hàng Trà Sen",
    sku: "BAG-KRAFT-M",
    customerSku: "TRASEN-BAG-01",
    cartons: 50,
    desiredDeliveryDate: "2026-12-20",
    status: "OPEN",
    requestedBy: CUSTOMER_ID,
    requestedAt: "2026-11-19T03:00:00Z",
    ...overrides,
  };
}

function projectRequest(overrides: Record<string, unknown> = {}) {
  return {
    id: "0q000000-0000-7000-8000-000000000002",
    projectId: PROJECT_ID,
    projectName: "Bộ ly Tết",
    customerId: CUSTOMER_ID,
    customerName: "Cửa hàng Trà Sen",
    requestedBy: CUSTOMER_ID,
    requestedAt: "2026-11-19T03:00:00Z",
    status: "OPEN",
    lines: [
      {
        designId: DESIGN_ID,
        designName: "Ly A",
        designStatus: "APPROVED",
        customerSku: "TRASEN-CUP-01",
        cartons: 10,
      },
    ],
    ...overrides,
  };
}

const CONVERSATIONS = "/chat/conversations";
/** Mục "Lập báo giá" của menu "⋯" (tên kèm dòng phụ lý do khi đang tắt). */
const CREATE = /^Lập báo giá/;
/** Mở menu "⋯" của dòng (tên nút mang tên dòng) rồi trả về menu (popover, ngoài bảng). */
async function openMenu(user: ReturnType<typeof userEvent.setup>, name = "Túi giấy kraft") {
  await user.click(await screen.findByRole("button", { name: `Thao tác khác — ${name}` }));
  return screen.findByRole("dialog");
}
/** Nút "Lập báo giá" hiện thẳng trên dòng khi lập được (rà UI WF-02 bo-02), không trong menu "⋯". */
const createButton = (name = "Túi giấy kraft") =>
  screen.findByRole("button", { name: `Lập báo giá — ${name}` });
/** Bấm "Lập báo giá" trên dòng. */
async function clickCreate(name = "Túi giấy kraft") {
  await userEvent.setup().click(await createButton(name));
}
/** Chọn một trạng thái trong cột "Trạng thái" của bảng "Bộ lọc" (danh sách tick). */
async function pickStatus(user: ReturnType<typeof userEvent.setup>, label: string) {
  const column = await screen.findByRole("region", { name: "Trạng thái" });
  await user.click(within(column).getByRole("option", { name: label }));
}
/** Mở popover Bộ lọc của toolbar (Radix Select bên trong cần các hàm con trỏ jsdom không có). */
async function openFilters(user: ReturnType<typeof userEvent.setup>) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
  await user.click(screen.getByRole("button", { name: "Bộ lọc" }));
}
const closureUrl = `/design-quote-requests/${REQUEST_ID}/closure`;

type Params = Record<string, unknown> | undefined;
const callsTo = (spy: ReturnType<typeof mockApi>["get"], url: string) =>
  spy.mock.calls.filter((call) => call[0] === url);

describe("Hộp yêu cầu báo giá thiết kế", () => {
  it("mặc định gọi status=OPEN, page=0", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request()]) },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    expect(await screen.findByText("Túi giấy kraft")).toBeInTheDocument();
    const params = callsTo(api.get, "/design-quote-requests")[0]?.[1] as { params: Params };
    expect(params.params).toMatchObject({ status: "OPEN", page: 0 });
    expect(screen.getByText("TRASEN-BAG-01")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();
  });

  it("Đóng một dòng chỉ khoá dòng đó, các dòng khác vẫn đóng được", async () => {
    const OTHER_ID = "0r000000-0000-7000-8000-000000000077";
    mockApi("SALES_STAFF", {
      get: {
        "/design-quote-requests": () =>
          bePage([request(), request({ id: OTHER_ID, designName: "Ly giấy" })]),
      },
      post: { [closureUrl]: () => new Promise(() => undefined) },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    const rowOf = (name: string) => {
      const row = screen.getByText(name).closest("tr");
      if (!row) throw new Error(`no row for ${name}`);
      return within(row);
    };
    await screen.findByText("Ly giấy");
    // "Lập báo giá" là nút riêng trên dòng; các thao tác khác trong menu "⋯" — tên nút mang tên dòng.
    expect(await createButton()).toBeEnabled();
    const menu = await openMenu(user);
    expect(within(menu).queryByRole("button", { name: CREATE })).toBeNull();
    await user.click(within(menu).getByRole("button", { name: "Đóng" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    // The modal confirm stays open while pending: open each row's menu through it (fireEvent ignores pointer-events).
    const closeOf = async (name: string) => {
      const trigger = rowOf(name).getByRole("button", {
        name: `Thao tác khác — ${name}`,
        hidden: true,
      });
      fireEvent.click(trigger);
      const rowMenu = await waitFor(() => {
        const content = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
        if (!content) throw new Error(`menu of ${name} is not open`);
        return content;
      });
      return within(rowMenu).getByRole("button", { name: "Đóng", hidden: true });
    };
    await waitFor(async () => expect(await closeOf("Túi giấy kraft")).toBeDisabled());
    expect(await closeOf("Ly giấy")).toBeEnabled();
  });

  it("Đóng gọi POST …/closure rồi tải lại; nút ẩn khi CLOSED", async () => {
    vi.spyOn(toast, "success").mockImplementation(() => undefined);
    let rows = [request()];
    const api = mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage(rows) },
      post: {
        [closureUrl]: () => {
          rows = [request({ status: "CLOSED" })];
          return null;
        },
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    const menu = await openMenu(user);
    await user.click(within(menu).getByRole("button", { name: "Đóng" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith(closureUrl));
    await waitFor(() => expect(callsTo(api.get, "/design-quote-requests")).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // CLOSED: menu "⋯" chỉ còn "Mở chat" — không còn "Đóng" lẫn "Lập báo giá".
    const closedMenu = await openMenu(user);
    await waitFor(() =>
      expect(within(closedMenu).queryByRole("button", { name: "Đóng" })).toBeNull(),
    );
    expect(within(closedMenu).queryByRole("button", { name: CREATE })).toBeNull();
    expect(within(closedMenu).getByRole("button", { name: "Mở chat" })).toBeEnabled();
  });

  it("thiếu quyền UPDATE hoặc đã CLOSED thì không có hành động Đóng", () => {
    const all = () => true;
    const noUpdate = (code: string) => code !== "design-quote-requests:UPDATE";
    const ids = (row: Record<string, unknown>, can: (code: string) => boolean) =>
      quoteRequestActions(request(row) as never, can as never).map((action) => action.id);
    expect(ids({}, all)).toContain("close");
    expect(ids({}, noUpdate)).not.toContain("close");
    expect(ids({ status: "CLOSED" }, all)).not.toContain("close");
    expect(ids({ status: "CLOSED" }, all)).not.toContain("create-quote");
  });

  // V20270130000100 (HOP-DONG-API-1 §B2, KE-HOACH §3.5): đóng yêu cầu báo giá là việc của Sale — Quản lý kinh doanh mất
  // `design-quote-requests:UPDATE`, mã kiểm vẫn như cũ (UI-only, BE trả 403)
  it.each([
    ["SALES_STAFF", true],
    ["SALES_MANAGER", false],
    ["ACCOUNTANT", false],
  ] as const)("%s: nút Đóng yêu cầu theo bộ quyền sau migration (%s)", (role, canClose) => {
    const held = new Set<string>(ROLE_PERMISSIONS[role]);
    const actions = quoteRequestActions(
      request() as never,
      ((code: string) => held.has(code)) as never,
    );
    expect(actions.some((action) => action.id === "close")).toBe(canClose);
  });

  it("Lập báo giá tắt khi PENDING_REVIEW với câu 'Lập được sau khi duyệt' (không lặp nhãn trạng thái)", async () => {
    mockApi("SALES_STAFF", {
      get: {
        "/design-quote-requests": () =>
          bePage([request({ designStatus: "PENDING_REVIEW", customerSku: undefined })]),
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    // Chưa lập được: "Mở chat" bật; "Lập báo giá" tắt vẫn hiện trong menu, lý do ở dòng phụ.
    const menu = await openMenu(user);
    expect(within(menu).getByRole("button", { name: "Mở chat" })).toBeEnabled();
    const create = within(menu).getByRole("button", { name: CREATE });
    expect(create).toBeDisabled();
    expect(create).toHaveTextContent(/^Lập báo giáLập được sau khi duyệt$/);
    const hints = quoteRequestActions(
      request({ designStatus: "PENDING_REVIEW" }) as never,
      () => true,
    );
    expect(hints.find((action) => action.id === "create-quote")?.hint).toBe(
      "Lập được sau khi duyệt",
    );
  });

  it("Lập báo giá tắt khi thiết kế đơn lẻ đã duyệt mà chưa có SKU riêng", async () => {
    mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request({ customerSku: undefined })]) },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    const menu = await openMenu(userEvent.setup());
    expect(within(menu).getByRole("button", { name: CREATE })).toBeDisabled();
    expect(within(menu).getByText("Thiết kế chưa có SKU riêng")).toBeInTheDocument();
  });

  it("Mở chat: tìm GET /chat/conversations?contextKind=DESIGN&contextId=… rồi chuyển /admin/chat/{id}", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        "/design-quote-requests": () => bePage([request()]),
        [CONVERSATIONS]: () => bePage([{ id: CONVERSATION_ID }]),
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    const menu = await openMenu(user);
    await user.click(within(menu).getByRole("button", { name: "Mở chat" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/chat/${CONVERSATION_ID}`));
    const query = (callsTo(api.get, CONVERSATIONS)[0]?.[1] as { params: URLSearchParams }).params;
    expect(query.get("contextKind")).toBe("DESIGN");
    expect(query.get("contextId")).toBe(DESIGN_ID);
    // BE bỏ hội thoại đã kết thúc nếu không gửi status: phải gửi đủ, kể cả CLOSED.
    expect(query.getAll("status")).toContain("CLOSED");
  });

  // §E3: BE chỉ trả hội thoại người gọi đọc được — rỗng không có nghĩa là khách chưa có hội thoại
  it("Mở chat khi không có hội thoại đọc được: báo 'Không có hội thoại bạn xem được', không chuyển trang", async () => {
    const info = vi.spyOn(toast, "info").mockImplementation(() => undefined);
    mockApi("SALES_STAFF", {
      get: {
        "/design-quote-requests": () => bePage([request()]),
        [CONVERSATIONS]: () => bePage([]),
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    const menu = await openMenu(user);
    await user.click(within(menu).getByRole("button", { name: "Mở chat" }));
    await waitFor(() => expect(info).toHaveBeenCalledWith("Không có hội thoại bạn xem được"));
    expect(push).not.toHaveBeenCalled();
  });

  it("Lập báo giá (đơn lẻ): POST …/quote không body, mở màn sửa báo giá, tải lại danh sách", async () => {
    const quoteUrl = `/design-quote-requests/${REQUEST_ID}/quote`;
    const api = mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request()]) },
      post: { [quoteUrl]: () => ({ id: QUOTE_ID, quoteNumber: "Q-1", status: "DRAFT" }) },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}/edit`));
    expect(api.post).toHaveBeenCalledWith(quoteUrl);
    // Không còn tìm hội thoại chat để lập báo giá.
    expect(callsTo(api.get, CONVERSATIONS)).toHaveLength(0);
    await waitFor(() => expect(callsTo(api.get, "/design-quote-requests")).toHaveLength(2));
  });

  it("Lập báo giá (dự án): POST …/quote của API dự án rồi mở màn sửa báo giá", async () => {
    const quoteUrl = `/design-project-quote-requests/${PROJECT_REQUEST_ID}/quote`;
    const api = mockApi("SALES_STAFF", {
      get: { "/design-project-quote-requests": () => bePage([projectRequest()]) },
      post: { [quoteUrl]: () => ({ id: QUOTE_ID, status: "DRAFT" }) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await clickCreate("Bộ ly Tết");
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}/edit`));
    expect(api.post).toHaveBeenCalledWith(quoteUrl);
    await waitFor(() => expect(callsTo(api.get, "/design-project-quote-requests")).toHaveLength(2));
  });

  it("Lập báo giá: yêu cầu đã trả lời từ trước, báo giá không còn nháp → mở trang chi tiết", async () => {
    mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request()]) },
      post: {
        [`/design-quote-requests/${REQUEST_ID}/quote`]: () => ({ id: QUOTE_ID, status: "SENT" }),
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}`));
  });

  it("Lập báo giá: nút tắt trong lúc đang gọi", async () => {
    let release: (value: { id: string; status: string }) => void = () => undefined;
    mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request()]) },
      post: {
        [`/design-quote-requests/${REQUEST_ID}/quote`]: () =>
          new Promise((resolve) => {
            release = resolve;
          }),
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    // Trong lúc đang gọi: nút "Lập báo giá" của dòng tắt
    await waitFor(async () => expect(await createButton()).toBeDisabled());
    release({ id: QUOTE_ID, status: "DRAFT" });
    await waitFor(() => expect(push).toHaveBeenCalled());
  });

  it.each([
    [
      "DESIGN_NOT_APPROVED",
      "Thiết kế chưa được duyệt hoặc chưa có SKU riêng — chưa lập báo giá được.",
    ],
    ["DESIGN_QUOTE_REQUEST_CLOSED", "Yêu cầu đã được đóng mà không lập báo giá."],
  ])(
    "Lập báo giá: 409 %s hiện câu riêng, không chuyển trang, tải lại danh sách",
    async (code, message) => {
      const error = vi.spyOn(toast, "error").mockImplementation(() => undefined);
      const api = mockApi("SALES_STAFF", {
        get: { "/design-quote-requests": () => bePage([request()]) },
        post: {
          [`/design-quote-requests/${REQUEST_ID}/quote`]: () => {
            throw apiError(409, code, undefined, "Message tiếng Anh của BE");
          },
        },
      });
      renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
      await clickCreate();
      await waitFor(() => expect(error).toHaveBeenCalledWith(message));
      expect(push).not.toHaveBeenCalled();
      // The row was stale (the button shows only on an OPEN, ready row): reload it.
      await waitFor(() => expect(callsTo(api.get, "/design-quote-requests")).toHaveLength(2));
    },
  );

  it("Lập báo giá (dự án): 409 tải lại danh sách yêu cầu dự án", async () => {
    vi.spyOn(toast, "error").mockImplementation(() => undefined);
    const api = mockApi("SALES_STAFF", {
      get: { "/design-project-quote-requests": () => bePage([projectRequest()]) },
      post: {
        [`/design-project-quote-requests/${PROJECT_REQUEST_ID}/quote`]: () => {
          throw apiError(409, "DESIGN_QUOTE_REQUEST_CLOSED");
        },
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await clickCreate("Bộ ly Tết");
    await waitFor(() => expect(callsTo(api.get, "/design-project-quote-requests")).toHaveLength(2));
    expect(push).not.toHaveBeenCalled();
  });

  it("Lập báo giá: trạng thái báo giá FE chưa biết vẫn mở trang chi tiết (F3)", async () => {
    mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request()]) },
      post: {
        [`/design-quote-requests/${REQUEST_ID}/quote`]: () => ({
          id: QUOTE_ID,
          status: "UNDER_LEGAL_REVIEW",
        }),
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}`));
  });

  it("Lập báo giá: 404 dùng câu không tìm thấy chung", async () => {
    const error = vi.spyOn(toast, "error").mockImplementation(() => undefined);
    mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request()]) },
      post: {
        [`/design-quote-requests/${REQUEST_ID}/quote`]: () => {
          throw apiError(404, "NOT_FOUND");
        },
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() => expect(error).toHaveBeenCalledWith("Không tìm thấy bản ghi."));
    expect(push).not.toHaveBeenCalled();
  });

  it("Lập báo giá: 403 dùng câu quyền chung", async () => {
    const error = vi.spyOn(toast, "error").mockImplementation(() => undefined);
    mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request()]) },
      post: {
        [`/design-quote-requests/${REQUEST_ID}/quote`]: () => {
          throw apiError(403, "FORBIDDEN");
        },
      },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("Bạn không có quyền thực hiện thao tác này."),
    );
  });

  it("?status=CLOSED gửi status=CLOSED; ?status=ALL bỏ status; ?page=2 gọi page=1", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request({ status: "CLOSED" })]) },
    });
    const sent = () =>
      callsTo(api.get, "/design-quote-requests").map((c) => (c[1] as { params: Params }).params);
    const closed = renderScreen(<DesignQuoteRequestList />, "SALES_STAFF", "?status=CLOSED");
    await screen.findByText("Túi giấy kraft");
    expect(sent()[0]).toMatchObject({ status: "CLOSED", page: 0 });
    closed.unmount();
    api.get.mockClear();
    const all = renderScreen(<DesignQuoteRequestList />, "SALES_STAFF", "?status=ALL");
    await screen.findByText("Túi giấy kraft");
    expect(sent()[0]).not.toHaveProperty("status");
    all.unmount();
    api.get.mockClear();
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF", "?page=2");
    await screen.findByText("Túi giấy kraft");
    expect(sent()[0]).toMatchObject({ status: "OPEN", page: 1 });
  });

  it("đổi trạng thái về trang đầu", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { "/design-quote-requests": () => bePage([request()]) },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF", "?page=3");
    await screen.findByText("Túi giấy kraft");
    const user = userEvent.setup();
    await openFilters(user);
    await pickStatus(user, "Đã đóng");
    await waitFor(() => {
      const last = callsTo(api.get, "/design-quote-requests").at(-1)?.[1] as { params: Params };
      expect(last.params).toMatchObject({ status: "CLOSED", page: 0 });
    });
  });

  it("API dự án gửi status=OPEN mặc định, bỏ status khi ?status=ALL", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { "/design-project-quote-requests": () => bePage([projectRequest()]) },
    });
    const sent = () =>
      callsTo(api.get, "/design-project-quote-requests").map(
        (c) => (c[1] as { params: Params }).params,
      );
    const open = renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    expect(await screen.findByText("Bộ ly Tết")).toBeInTheDocument();
    // Hồ sơ Kinh doanh: mặc định "Khách của tôi" (Q-4 responsibleToMe)
    expect(sent()[0]).toEqual({
      page: 0,
      size: expect.any(Number),
      status: "OPEN",
      responsibleToMe: true,
    });
    // Các dòng của dự án nằm ở trang chi tiết; danh sách hiện tiến độ duyệt
    expect(screen.getByText("Đã duyệt 1/1")).toBeInTheDocument();
    open.unmount();
    api.get.mockClear();
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?status=ALL");
    await screen.findByText("Bộ ly Tết");
    expect(sent()[0]).toEqual({ page: 0, size: expect.any(Number), responsibleToMe: true });
  });

  // Q-3 / Q-4 (HOP-DONG-API-1 §E11): link "sẵn sàng" / "chờ thiết kế" của "Việc của bạn" gửi đúng tham số BE
  it.each([
    ["đơn lẻ", "/design-quote-requests", "?status=OPEN&ready=true&responsibleToMe=true", true],
    [
      "dự án",
      "/design-project-quote-requests",
      "?status=OPEN&ready=false&responsibleToMe=true",
      false,
    ],
  ] as const)(
    "%s: URL ready + responsibleToMe → gửi BE đúng như vậy",
    async (_kind, path, search, ready) => {
      const api = mockApi("SALES_STAFF", {
        get: {
          [path]: () =>
            bePage<unknown>(path.includes("project") ? [projectRequest()] : [request()]),
        },
      });
      renderScreen(
        path.includes("project") ? <ProjectQuoteRequestList /> : <DesignQuoteRequestList />,
        "SALES_STAFF",
        search,
      );
      await waitFor(() => expect(callsTo(api.get, path).length).toBeGreaterThan(0));
      const params = (callsTo(api.get, path).at(-1)?.[1] as { params: Params }).params;
      expect(params).toEqual({
        page: 0,
        size: expect.any(Number),
        status: "OPEN",
        ready,
        responsibleToMe: true,
      });
    },
  );

  it("Quản lý kinh doanh: mặc định xem mọi khách (không gửi responsibleToMe); bật công tắc thì gửi", async () => {
    const api = mockApi("SALES_MANAGER", {
      get: { "/design-quote-requests": () => bePage([request()]) },
    });
    renderScreen(<DesignQuoteRequestList />, "SALES_MANAGER");
    await screen.findByText("Túi giấy kraft");
    const first = callsTo(api.get, "/design-quote-requests")[0]?.[1] as { params: Params };
    expect(first.params).toEqual({ page: 0, size: expect.any(Number), status: "OPEN" });
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() => {
      const last = callsTo(api.get, "/design-quote-requests").at(-1)?.[1] as { params: Params };
      expect(last.params).toMatchObject({ responsibleToMe: true });
    });
  });

  it("dự án: chọn 'Đã đóng' gửi status=CLOSED và về trang đầu", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { "/design-project-quote-requests": () => bePage([projectRequest()]) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?page=3");
    await screen.findByText("Bộ ly Tết");
    const user = userEvent.setup();
    await openFilters(user);
    await pickStatus(user, "Đã đóng");
    await waitFor(() => {
      const last = callsTo(api.get, "/design-project-quote-requests").at(-1)?.[1] as {
        params: Params;
      };
      expect(last.params).toMatchObject({ status: "CLOSED", page: 0 });
    });
  });

  it("dự án: một dòng chưa có SKU riêng thì Lập báo giá tắt", () => {
    const row = projectRequest({
      lines: [{ designId: DESIGN_ID, designName: "Ly A", designStatus: "APPROVED", cartons: 10 }],
    });
    const action = quoteRequestActions(row as never, () => true).find(
      (item) => item.id === "create-quote",
    );
    expect(action?.enabled).toBe(false);
  });
});

describe("Yêu cầu báo giá — mặc định 'Khách của tôi' của hồ sơ không phải bộ lọc (BO1-4)", () => {
  const PATH = "/design-quote-requests";
  const lastParams = (api: ReturnType<typeof mockApi>) =>
    (callsTo(api.get, PATH).at(-1)?.[1] as { params: Params }).params;

  it("Sale ở mặc định: rỗng là câu của hàng việc, 'Đặt lại' khoá, BE nhận responsibleToMe=true", async () => {
    const api = mockApi("SALES_STAFF", { get: { [PATH]: () => bePage([]) } });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    expect(await screen.findByText("Chưa có yêu cầu báo giá nào đang mở")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
    expect(lastParams(api)).toMatchObject({ responsibleToMe: true });
  });

  it("Sale tắt 'Khách của tôi': 'Đặt lại' bấm được", async () => {
    const api = mockApi("SALES_STAFF", { get: { [PATH]: () => bePage([request()]) } });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF");
    await screen.findByText("Túi giấy kraft");
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() => expect(lastParams(api)?.responsibleToMe).toBeUndefined());
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeEnabled();
  });

  it("Sale đang tắt (URL responsibleToMe=false): 'Đặt lại' → BE nhận lại responsibleToMe=true, 'Đặt lại' khoá", async () => {
    const api = mockApi("SALES_STAFF", { get: { [PATH]: () => bePage([request()]) } });
    renderScreen(<DesignQuoteRequestList />, "SALES_STAFF", "?responsibleToMe=false");
    await screen.findByText("Túi giấy kraft");
    expect(lastParams(api)?.responsibleToMe).toBeUndefined();
    await userEvent.click(screen.getByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(lastParams(api)).toMatchObject({ responsibleToMe: true }));
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  });

  it("Quản lý kinh doanh bật (URL): 'Đặt lại' → tắt", async () => {
    const api = mockApi("SALES_MANAGER", { get: { [PATH]: () => bePage([request()]) } });
    renderScreen(<DesignQuoteRequestList />, "SALES_MANAGER", "?responsibleToMe=true");
    await screen.findByText("Túi giấy kraft");
    await userEvent.click(screen.getByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(lastParams(api)?.responsibleToMe).toBeUndefined());
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  });
});
