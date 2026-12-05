import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/shared/Toast";
import { apiError, bePage, mockApi, renderScreen, ROLE_PERMISSIONS } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { ProjectQuoteRequestList } from "..";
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

const REQUEST_ID = "0q000000-0000-7000-8000-000000000002";
const DESIGN_ID = "0d000000-0000-7000-8000-000000000001";
const PROJECT_ID = "0p000000-0000-7000-8000-000000000001";
const CUSTOMER_ID = "0c000000-0000-7000-8000-000000000009";
const CONVERSATION_ID = "0v000000-0000-7000-8000-000000000001";
const QUOTE_ID = "0z000000-0000-7000-8000-000000000001";
/** Chỉ còn yêu cầu báo giá theo dự án (BE PR #560). */
const LIST = "/design-project-quote-requests";
const NAME = "Bộ ly Tết";

/** Yêu cầu báo giá của dự án "Bộ ly Tết": một thiết kế đã duyệt, 10 thùng; trường null đã bị BE bỏ. */
function request(overrides: Record<string, unknown> = {}) {
  return {
    id: REQUEST_ID,
    projectId: PROJECT_ID,
    projectName: NAME,
    customerId: CUSTOMER_ID,
    customerName: "Cửa hàng Trà Sen",
    requestedBy: CUSTOMER_ID,
    requestedAt: "2026-11-19T03:00:00Z",
    status: "OPEN",
    version: 3,
    approvedCount: 1,
    lineCount: 1,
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
/** Một dòng thiết kế ở trạng thái khác (không SKU riêng). */
const withLine = (line: Record<string, unknown>) =>
  request({
    approvedCount: line.designStatus === "APPROVED" ? 1 : 0,
    lines: [{ designId: DESIGN_ID, designName: "Ly A", cartons: 10, ...line }],
  });

const CONVERSATIONS = "/chat/conversations";
/** Mục "Lập báo giá" của menu "⋯" (tên kèm dòng phụ lý do khi đang tắt). */
const CREATE = /^Lập báo giá/;
/** Mở menu "⋯" của dòng (tên nút mang tên dòng) rồi trả về menu (popover, ngoài bảng). */
async function openMenu(user: ReturnType<typeof userEvent.setup>, name = NAME) {
  await user.click(await screen.findByRole("button", { name: `Thao tác khác — ${name}` }));
  return screen.findByRole("dialog");
}
/** Nút "Lập báo giá" hiện thẳng trên dòng khi lập được (rà UI WF-02 bo-02), không trong menu "⋯". */
const createButton = (name = NAME) =>
  screen.findByRole("button", { name: `Lập báo giá — ${name}` });
/** Bấm "Lập báo giá" trên dòng. */
async function clickCreate(name = NAME) {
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
const closureUrl = `${LIST}/${REQUEST_ID}/closure`;
const quoteUrl = `${LIST}/${REQUEST_ID}/quote`;

type Params = Record<string, unknown> | undefined;
const callsTo = (spy: ReturnType<typeof mockApi>["get"], url: string) =>
  spy.mock.calls.filter((call) => call[0] === url);

describe("Hộp yêu cầu báo giá thiết kế (chỉ còn theo dự án)", () => {
  it("mặc định gọi API dự án với page=0, KHÔNG status, KHÔNG 'Khách của tôi' (kể cả hồ sơ Kinh doanh); ?status=OPEN gửi status", async () => {
    const api = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    const sent = () => callsTo(api.get, LIST).map((c) => (c[1] as { params: Params }).params);
    const open = renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    expect(await screen.findByText(NAME)).toBeInTheDocument();
    // Trang này mặc định "Tất cả" và tắt "Khách của tôi" cho mọi hồ sơ (kể cả Kinh doanh)
    expect(sent()[0]).toEqual({ page: 0, size: expect.any(Number) });
    // Các dòng của dự án nằm ở trang chi tiết; danh sách hiện tiến độ duyệt
    expect(screen.getByText("Đã duyệt 1/1")).toBeInTheDocument();
    // Không còn gọi hộp yêu cầu từng bản (BE PR #560: 404)
    expect(api.get.mock.calls.map((call) => call[0])).not.toContain("/design-quote-requests");
    open.unmount();
    api.get.mockClear();
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?status=OPEN");
    await screen.findByText(NAME);
    expect(sent()[0]).toEqual({ page: 0, size: expect.any(Number), status: "OPEN" });
  });

  it("Đóng một dòng chỉ khoá dòng đó, các dòng khác vẫn đóng được", async () => {
    const OTHER_ID = "0r000000-0000-7000-8000-000000000077";
    mockApi("SALES_STAFF", {
      get: {
        [LIST]: () => bePage([request(), request({ id: OTHER_ID, projectName: "Bộ túi giấy" })]),
      },
      post: { [closureUrl]: () => new Promise(() => undefined) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    const rowOf = (name: string) => {
      const row = screen.getByText(name).closest("tr");
      if (!row) throw new Error(`no row for ${name}`);
      return within(row);
    };
    await screen.findByText("Bộ túi giấy");
    // "Lập báo giá" là nút riêng trên dòng; các thao tác khác trong menu "⋯" — tên nút mang tên dòng.
    expect(await createButton()).toBeEnabled();
    const menu = await openMenu(user);
    expect(within(menu).queryByRole("button", { name: CREATE })).toBeNull();
    await user.click(within(menu).getByRole("button", { name: "Đóng" }));
    const dialog = await screen.findByRole("dialog", { name: "Đóng yêu cầu báo giá?" });
    await user.type(within(dialog).getByLabelText("Lý do đóng"), "Khách đổi ý");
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
    await waitFor(async () => expect(await closeOf(NAME)).toBeDisabled());
    expect(await closeOf("Bộ túi giấy")).toBeEnabled();
  });

  it("Đóng gửi POST …/closure kèm lý do rồi tải lại; CLOSED thì không còn Đóng / Lập báo giá", async () => {
    vi.spyOn(toast, "success").mockImplementation(() => undefined);
    let rows = [request()];
    const api = mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage(rows) },
      post: {
        [closureUrl]: () => {
          rows = [request({ status: "CLOSED", closedOutcome: "CLOSED_BY_STAFF" })];
          return null;
        },
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    const menu = await openMenu(user);
    await user.click(within(menu).getByRole("button", { name: "Đóng" }));
    const dialog = await screen.findByRole("dialog", { name: "Đóng yêu cầu báo giá?" });
    await user.type(within(dialog).getByLabelText("Lý do đóng"), "Khách đổi ý");
    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(closureUrl, { reason: "Khách đổi ý" }),
    );
    await waitFor(() => expect(callsTo(api.get, LIST)).toHaveLength(2));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // CLOSED: menu "⋯" không còn "Đóng" lẫn "Lập báo giá"; "Mở chat" vẫn còn.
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

  it("Lập báo giá tắt khi còn thiết kế PENDING_REVIEW với lý do ngắn", async () => {
    mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([withLine({ designStatus: "PENDING_REVIEW" })]) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    // Chưa lập được: "Mở chat" bật; "Lập báo giá" tắt vẫn hiện trong menu, lý do ở dòng phụ.
    const menu = await openMenu(user);
    expect(within(menu).getByRole("button", { name: "Mở chat" })).toBeEnabled();
    const create = within(menu).getByRole("button", { name: CREATE });
    expect(create).toBeDisabled();
    expect(create).toHaveTextContent(/^Lập báo giáChưa duyệt$/);
  });

  it("Lập báo giá tắt khi thiết kế đã duyệt mà chưa có SKU riêng", async () => {
    mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([withLine({ designStatus: "APPROVED" })]) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const menu = await openMenu(userEvent.setup());
    expect(within(menu).getByRole("button", { name: CREATE })).toBeDisabled();
    expect(within(menu).getByText("Thiết kế chưa có SKU riêng")).toBeInTheDocument();
  });

  it("Mở chat: tìm GET /chat/conversations?contextKind=DESIGN_PROJECT&contextId=… rồi chuyển /admin/chat/{id}", async () => {
    const api = mockApi("SALES_STAFF", {
      get: {
        [LIST]: () => bePage([request()]),
        [CONVERSATIONS]: () => bePage([{ id: CONVERSATION_ID }]),
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    const menu = await openMenu(user);
    await user.click(within(menu).getByRole("button", { name: "Mở chat" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/chat/${CONVERSATION_ID}`));
    const query = (callsTo(api.get, CONVERSATIONS)[0]?.[1] as { params: URLSearchParams }).params;
    expect(query.get("contextKind")).toBe("DESIGN_PROJECT");
    expect(query.get("contextId")).toBe(PROJECT_ID);
    // BE bỏ hội thoại đã kết thúc nếu không gửi status: phải gửi đủ, kể cả CLOSED.
    expect(query.getAll("status")).toContain("CLOSED");
  });

  // §E3: BE chỉ trả hội thoại người gọi đọc được — rỗng không có nghĩa là khách chưa có hội thoại
  it("Mở chat khi không có hội thoại đọc được: báo 'Không có hội thoại bạn xem được', không chuyển trang", async () => {
    const info = vi.spyOn(toast, "info").mockImplementation(() => undefined);
    mockApi("SALES_STAFF", {
      get: {
        [LIST]: () => bePage([request()]),
        [CONVERSATIONS]: () => bePage([]),
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    const user = userEvent.setup();
    const menu = await openMenu(user);
    await user.click(within(menu).getByRole("button", { name: "Mở chat" }));
    await waitFor(() => expect(info).toHaveBeenCalledWith("Không có hội thoại bạn xem được"));
    expect(push).not.toHaveBeenCalled();
  });

  it("Lập báo giá: POST …/quote của API dự án không body, mở màn sửa báo giá, tải lại danh sách", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([request()]) },
      post: { [quoteUrl]: () => ({ id: QUOTE_ID, quoteNumber: "Q-1", status: "DRAFT" }) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}/edit`));
    expect(api.post).toHaveBeenCalledWith(quoteUrl);
    // Không còn tìm hội thoại chat để lập báo giá.
    expect(callsTo(api.get, CONVERSATIONS)).toHaveLength(0);
    await waitFor(() => expect(callsTo(api.get, LIST)).toHaveLength(2));
  });

  it("Lập báo giá: yêu cầu đã trả lời từ trước, báo giá không còn nháp → mở trang chi tiết", async () => {
    mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([request()]) },
      post: { [quoteUrl]: () => ({ id: QUOTE_ID, status: "SENT" }) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}`));
  });

  it("Lập báo giá: nút tắt trong lúc đang gọi", async () => {
    let release: (value: { id: string; status: string }) => void = () => undefined;
    mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([request()]) },
      post: {
        [quoteUrl]: () =>
          new Promise((resolve) => {
            release = resolve;
          }),
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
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
        get: { [LIST]: () => bePage([request()]) },
        post: {
          [quoteUrl]: () => {
            throw apiError(409, code, undefined, "Message tiếng Anh của BE");
          },
        },
      });
      renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
      await clickCreate();
      await waitFor(() => expect(error).toHaveBeenCalledWith(message));
      expect(push).not.toHaveBeenCalled();
      // The row was stale (the button shows only on an OPEN, ready row): reload it.
      await waitFor(() => expect(callsTo(api.get, LIST)).toHaveLength(2));
    },
  );

  it("Lập báo giá: trạng thái báo giá FE chưa biết vẫn mở trang chi tiết (F3)", async () => {
    mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([request()]) },
      post: { [quoteUrl]: () => ({ id: QUOTE_ID, status: "UNDER_LEGAL_REVIEW" }) },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/admin/quotes/${QUOTE_ID}`));
  });

  it("Lập báo giá: 404 dùng câu không tìm thấy chung", async () => {
    const error = vi.spyOn(toast, "error").mockImplementation(() => undefined);
    mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([request()]) },
      post: {
        [quoteUrl]: () => {
          throw apiError(404, "NOT_FOUND");
        },
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() => expect(error).toHaveBeenCalledWith("Không tìm thấy bản ghi."));
    expect(push).not.toHaveBeenCalled();
  });

  it("Lập báo giá: 403 dùng câu quyền chung", async () => {
    const error = vi.spyOn(toast, "error").mockImplementation(() => undefined);
    mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([request()]) },
      post: {
        [quoteUrl]: () => {
          throw apiError(403, "FORBIDDEN");
        },
      },
    });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await clickCreate();
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("Bạn không có quyền thực hiện thao tác này."),
    );
  });

  it("?status=CLOSED gửi status=CLOSED; ?page=2 gọi page=1", async () => {
    const api = mockApi("SALES_STAFF", {
      get: { [LIST]: () => bePage([request({ status: "CLOSED" })]) },
    });
    const sent = () => callsTo(api.get, LIST).map((c) => (c[1] as { params: Params }).params);
    const closed = renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?status=CLOSED");
    await screen.findByText(NAME);
    expect(sent()[0]).toMatchObject({ status: "CLOSED", page: 0 });
    closed.unmount();
    api.get.mockClear();
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?page=2");
    await screen.findByText(NAME);
    expect(sent()[0]).toEqual({ page: 1, size: expect.any(Number) });
  });

  it("chọn 'Đã đóng' gửi status=CLOSED và về trang đầu", async () => {
    const api = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?page=3");
    await screen.findByText(NAME);
    const user = userEvent.setup();
    await openFilters(user);
    await pickStatus(user, "Đã đóng");
    await waitFor(() => {
      const last = callsTo(api.get, LIST).at(-1)?.[1] as { params: Params };
      expect(last.params).toMatchObject({ status: "CLOSED", page: 0 });
    });
  });

  // Q-4 (HOP-DONG-API-1 §E11): link "sẵn sàng" / "chờ thiết kế" của "Việc của bạn" gửi đúng tham số BE
  it.each([
    ["sẵn sàng", "?status=OPEN&ready=true&responsibleToMe=true", true],
    ["chờ thiết kế", "?status=OPEN&ready=false&responsibleToMe=true", false],
  ] as const)(
    "%s: URL ready + responsibleToMe → gửi BE đúng như vậy",
    async (_kind, search, ready) => {
      const api = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
      renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", search);
      await waitFor(() => expect(callsTo(api.get, LIST).length).toBeGreaterThan(0));
      const params = (callsTo(api.get, LIST).at(-1)?.[1] as { params: Params }).params;
      expect(params).toEqual({
        page: 0,
        size: expect.any(Number),
        status: "OPEN",
        ready,
        responsibleToMe: true,
      });
    },
  );

  it("Quản lý kinh doanh: mặc định xem mọi khách và mọi trạng thái; bật công tắc thì gửi responsibleToMe", async () => {
    const api = mockApi("SALES_MANAGER", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_MANAGER");
    await screen.findByText(NAME);
    const first = callsTo(api.get, LIST)[0]?.[1] as { params: Params };
    expect(first.params).toEqual({ page: 0, size: expect.any(Number) });
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() => {
      const last = callsTo(api.get, LIST).at(-1)?.[1] as { params: Params };
      expect(last.params).toMatchObject({ responsibleToMe: true });
    });
  });
});

describe("Yêu cầu báo giá — 'Khách của tôi' tắt mặc định ở trang này, cho mọi hồ sơ (WF01)", () => {
  const lastParams = (api: ReturnType<typeof mockApi>) =>
    (callsTo(api.get, LIST).at(-1)?.[1] as { params: Params }).params;

  it("Sale ở mặc định: công tắc tắt, rỗng là câu của hàng việc, 'Đặt lại' khoá, BE không nhận responsibleToMe", async () => {
    const api = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    expect(await screen.findByText("Chưa có yêu cầu báo giá dự án nào")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Khách của tôi" })).not.toBeChecked();
    expect(lastParams(api)?.responsibleToMe).toBeUndefined();
  });

  it("Sale bật 'Khách của tôi': BE nhận responsibleToMe=true, 'Đặt lại' bấm được và đưa về tắt", async () => {
    const api = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await screen.findByText(NAME);
    await userEvent.click(screen.getByRole("switch", { name: "Khách của tôi" }));
    await waitFor(() => expect(lastParams(api)).toMatchObject({ responsibleToMe: true }));
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Đặt lại" }));
    // Về mặc định (tắt): dữ liệu của khoá mặc định còn trong cache nên không gọi lại BE — kiểm công tắc và nút
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Khách của tôi" })).not.toBeChecked(),
    );
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  });

  it("Sale mở link có responsibleToMe=true (việc của bạn): BE nhận true", async () => {
    const api = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?responsibleToMe=true");
    await screen.findByText(NAME);
    expect(lastParams(api)).toMatchObject({ responsibleToMe: true });
  });

  it("Quản lý kinh doanh bật (URL): 'Đặt lại' → tắt", async () => {
    const api = mockApi("SALES_MANAGER", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_MANAGER", "?responsibleToMe=true");
    await screen.findByText(NAME);
    await userEvent.click(screen.getByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(lastParams(api)?.responsibleToMe).toBeUndefined());
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  });
});

describe("Yêu cầu báo giá — viên lọc chỉ hiện khi lọc đang bật (WF01)", () => {
  const lastParams = (api: ReturnType<typeof mockApi>) =>
    (callsTo(api.get, LIST).at(-1)?.[1] as { params: Params }).params;

  it("mặc định: 'Trạng thái Tất cả', không có viên 'Thiết kế' / 'Dự án'; không lọc nào → 'Đặt lại' khoá", async () => {
    mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF");
    await screen.findByText(NAME);
    expect(screen.getAllByText("Trạng thái").length).toBeGreaterThan(0);
    expect(screen.queryByText("Sẵn sàng báo giá")).not.toBeInTheDocument();
    expect(screen.queryByText("Chờ thiết kế")).not.toBeInTheDocument();
    expect(screen.queryByText("Dự án đã chọn")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đặt lại" })).toBeDisabled();
  });

  it("?ready=true hiện viên 'Thiết kế Sẵn sàng báo giá' và gửi ready=true; bấm X bỏ viên", async () => {
    const api = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?ready=true");
    await screen.findByText(NAME);
    expect(screen.getByText("Sẵn sàng báo giá")).toBeInTheDocument();
    expect(lastParams(api)).toMatchObject({ ready: true });
    await userEvent.click(screen.getByRole("button", { name: "Xoá Thiết kế" }));
    await waitFor(() => expect(screen.queryByText("Sẵn sàng báo giá")).not.toBeInTheDocument());
  });

  it("?ready=false hiện 'Chờ thiết kế'; ?projectId hiện viên 'Dự án' và gửi projectId", async () => {
    const api = mockApi("SALES_STAFF", { get: { [LIST]: () => bePage([request()]) } });
    renderScreen(<ProjectQuoteRequestList />, "SALES_STAFF", "?ready=false&projectId=0p-other");
    await screen.findByText(NAME);
    expect(screen.getByText("Chờ thiết kế")).toBeInTheDocument();
    expect(screen.getByText("Dự án đã chọn")).toBeInTheDocument();
    expect(lastParams(api)).toMatchObject({ ready: false, projectId: "0p-other" });
  });
});
