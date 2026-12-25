/**
 * "Tiến độ đơn của khách" (HOP-DONG-API-1 §E6): gate `production-schedule:VIEW_PAGE` + `:READ`; tab = `view`; "Khách tôi
 * phụ trách" mặc định TẮT ở trang này, kể cả hồ sơ `sales` (WF03); tham số URL đi nguyên sang BE `GET /production-progress`; cột,
 * link và thao tác theo quyền; năm trạng thái của danh sách.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  PRODUCTION_ORDER_PERMISSIONS,
  PRODUCTION_SCHEDULE_PERMISSIONS,
  UI_LABELS,
} from "@/constants";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

import { OrderProgressPage } from "../components/OrderProgressPage";
import { progressResponse, progressRow } from "../__fixtures__/progress";

import type { PermissionCode } from "@/lib/auth";
import type { TestRole } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/order-progress",
}));

const PATH = "/production-progress";
const SCHEDULE = [PRODUCTION_SCHEDULE_PERMISSIONS.viewPage, PRODUCTION_SCHEDULE_PERMISSIONS.read];

/** "Khách của tôi" là công tắc trên thanh, như danh sách báo giá. */
const mineSwitch = () => screen.findByRole("switch", { name: "Khách của tôi" });

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

/** Thanh "Cấu hình / Đặt lại" chỉ hiện khi danh sách lệch mặc định (R6 B1) — ẩn hẳn hoặc nút bị khoá đều là "không có". */
function expectNoReset() {
  const reset = screen.queryByRole("button", { name: "Đặt lại" });
  if (reset) expect(reset).toBeDisabled();
}

function setup(
  role: TestRole,
  search = "",
  options: { extra?: readonly PermissionCode[]; handler?: () => unknown } = {},
) {
  const { get } = mockApi(
    role,
    { get: { [PATH]: options.handler ?? (() => progressResponse([progressRow()])) } },
    { extra: options.extra ?? SCHEDULE },
  );
  renderScreen(<OrderProgressPage />, role, search);
  const calls = () =>
    get.mock.calls
      .filter(([url]) => url === PATH)
      .map(([, config]) => (config as { params: Record<string, unknown> }).params);
  return { get, calls };
}

describe("Tiến độ đơn của khách — hồ sơ công việc và tham số BE", () => {
  it("Sale (hồ sơ sales): trang mở ở tab Tất cả, KHÔNG lọc khách phụ trách (khác mặc định chung), không gửi view", async () => {
    const { calls } = setup("SALES_STAFF");
    expect(await screen.findByText("SO-2026-0042")).toBeInTheDocument();
    expect(calls().length).toBeGreaterThan(0);
    for (const params of calls()) {
      expect(params.responsibleToMe).toBeUndefined();
      expect(params.view).toBeUndefined();
    }
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
    expect(await mineSwitch()).not.toBeChecked();
    expectNoReset();
  });

  it("Sales Manager (hồ sơ sales-lead) mở ?view=AT_RISK (ô 'Đơn có rủi ro') → gửi đúng view, không lọc khách phụ trách", async () => {
    const { calls } = setup("SALES_MANAGER", "?view=AT_RISK");
    expect(await screen.findByText("SO-2026-0042")).toBeInTheDocument();
    expect(calls().at(-1)).toMatchObject({ view: "AT_RISK", responsibleToMe: undefined });
    expect(screen.getByRole("tab", { name: "Có nguy cơ trễ" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it.each([
    [
      "?view=AWAITING_SAMPLE&responsibleToMe=true",
      { view: "AWAITING_SAMPLE", responsibleToMe: true },
    ],
    ["?view=AT_RISK&responsibleToMe=true", { view: "AT_RISK", responsibleToMe: true }],
  ])("link của ô 'Mẫu và tiến độ' %s → gửi nguyên tham số cho BE", async (search, expected) => {
    const { calls } = setup("SALES_MANAGER", search);
    await screen.findByText("SO-2026-0042");
    expect(calls().at(-1)).toMatchObject(expected);
  });

  it("Sale mở ?responsibleToMe=true → URL thắng mặc định, lọc khách phụ trách", async () => {
    const { calls } = setup("SALES_STAFF", "?responsibleToMe=true");
    await screen.findByText("SO-2026-0042");
    expect(calls().every((params) => params.responsibleToMe === true)).toBe(true);
  });

  it("bấm tab 'Chờ khách duyệt mẫu' → gọi lại với view=AWAITING_SAMPLE", async () => {
    const { calls } = setup("SALES_STAFF");
    await screen.findByText("SO-2026-0042");
    await userEvent.setup().click(screen.getByRole("tab", { name: "Chờ khách duyệt mẫu" }));
    await waitFor(() => expect(calls().at(-1)?.view).toBe("AWAITING_SAMPLE"));
  });

  it("người không có production-schedule:VIEW_PAGE (Quản lý kho trong bộ quyền test) → không gọi BE, không có bảng", async () => {
    const { calls } = setup("WAREHOUSE_MANAGER", "", { extra: [] });
    await waitFor(() => expect(screen.queryByRole("table")).not.toBeInTheDocument());
    expect(calls()).toHaveLength(0);
  });
});

describe("Tiến độ đơn của khách — cột, link và thao tác", () => {
  it("một dòng: khách và Sale phụ trách, đợt + cửa sổ, trạng thái đợt + trễ, kho xuất, thùng, đơn sản xuất, vòng mẫu, cảnh báo; số đơn", async () => {
    setup("SALES_STAFF");
    const row = (await screen.findByText("SO-2026-0042")).closest("tr") as HTMLElement;
    expect(row).toHaveTextContent("Công ty Bao Bì An Phát");
    expect(row).toHaveTextContent("Đợt 2");
    expect(row).toHaveTextContent("10/12/2026 – 15/12/2026");
    expect(row).toHaveTextContent("Chờ hàng");
    expect(within(row).getByText("Trễ")).toBeInTheDocument();
    expect(row).toHaveTextContent("Kho Hà Nội");
    expect(row).toHaveTextContent("CUP-12OZ: 3/8 thùng");
    expect(row).toHaveTextContent("PRD-20261120-0001");
    // Ngày và số thùng đã nhận của đơn sản xuất nằm ở ngăn chi tiết (SampleRoundDrawer), không ở bảng
    expect(row).not.toHaveTextContent("40/100 thùng");
    expect(row).toHaveTextContent("Vòng 3 chờ khách duyệt");
    expect(within(row).getByText("Vượt số vòng miễn phí")).toBeInTheDocument();
    // Whom to ask stands under the customer; its own column is off by default so the table fits 1440 px
    expect(within(row).getByText("Nguyễn Văn Sale")).toBeInTheDocument();
    expect(row).not.toHaveTextContent("KH-001");
    expect(screen.queryByRole("columnheader", { name: /Sale phụ trách/ })).not.toBeInTheDocument();
    expect(screen.getByText("1 đợt giao · 1 đơn")).toBeInTheDocument();
  });

  it("bật cột 'Sale phụ trách' → tên Sale chuyển sang cột đó, dưới tên khách là mã khách", async () => {
    setup("SALES_MANAGER");
    const user = userEvent.setup();
    await screen.findByText("SO-2026-0042");
    await user.click(screen.getByRole("button", { name: UI_LABELS.listToolbar.columns }));
    await user.click(screen.getByRole("option", { name: "Sale phụ trách" }));
    await user.keyboard("{Escape}");
    expect(await screen.findByRole("columnheader", { name: /Sale phụ trách/ })).toBeInTheDocument();
    const row = screen.getByText("SO-2026-0042").closest("tr") as HTMLElement;
    expect(within(row).getAllByText("Nguyễn Văn Sale")).toHaveLength(1);
    expect(within(row).getByText("KH-001")).toBeInTheDocument();
  });

  it("Sale: mã đơn sản xuất là link (có production-orders:VIEW_PAGE); thao tác Mở chat → /admin/chat?customerId=, Mở đơn", async () => {
    setup("SALES_STAFF");
    const row = (await screen.findByText("SO-2026-0042")).closest("tr") as HTMLElement;
    expect(within(row).getByRole("link", { name: "PRD-20261120-0001" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.productionOrders.detail("po-1"),
    );
    await userEvent
      .setup()
      .click(within(row).getByRole("button", { name: "Thao tác với SO-2026-0042 đợt 2" }));
    expect(await screen.findByRole("link", { name: /Mở chat/ })).toHaveAttribute(
      "href",
      `${ADMIN_ROUTES.chat.list}?customerId=cus-1`,
    );
    expect(screen.getByRole("link", { name: /Mở đơn/ })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.detail("so-1"),
    );
  });

  it("Sales Manager (không có production-orders:VIEW_PAGE trong bộ quyền test): mã đơn sản xuất là chữ, không link", async () => {
    setup("SALES_MANAGER");
    const row = (await screen.findByText("SO-2026-0042")).closest("tr") as HTMLElement;
    expect(within(row).getByText("PRD-20261120-0001")).toBeInTheDocument();
    expect(within(row).queryByRole("link", { name: "PRD-20261120-0001" })).not.toBeInTheDocument();
  });

  it("Sale có thêm production-orders:VIEW_PAGE nhưng đợt không cần sản xuất → nói không cần sản xuất", async () => {
    setup("SALES_STAFF", "", {
      extra: [...SCHEDULE, PRODUCTION_ORDER_PERMISSIONS.viewPage],
      handler: () =>
        progressResponse([progressRow({ productionOrder: undefined, sampleRound: undefined })]),
    });
    const row = (await screen.findByText("SO-2026-0042")).closest("tr") as HTMLElement;
    expect(row).toHaveTextContent("Không cần sản xuất");
  });
});

describe("Tiến độ đơn của khách — trạng thái danh sách", () => {
  it("rỗng, không lọc (Sales Manager) → 'Không có đơn nào đang chờ'", async () => {
    setup("SALES_MANAGER", "", { handler: () => progressResponse([]) });
    expect(await screen.findByText("Không có đơn nào đang chờ")).toBeInTheDocument();
  });

  it("rỗng ở mặc định của Sale (tất cả khách) → 'Không có đơn nào đang chờ', không 'Bỏ bộ lọc', không 'Đặt lại' (BO1-4)", async () => {
    const { calls } = setup("SALES_STAFF", "", { handler: () => progressResponse([]) });
    expect(await screen.findByText("Không có đơn nào đang chờ")).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bỏ bộ lọc" })).not.toBeInTheDocument();
    expectNoReset();
    expect(calls().at(-1)?.responsibleToMe).toBeUndefined();
  });

  it("chuẩn danh sách ERP: không còn ô tick / ô chọn rời; Khách, Đơn bán lọc trên header cột; có ẩn hiện cột", async () => {
    setup("SALES_STAFF");
    await screen.findAllByRole("row");
    expect(await mineSwitch()).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Chọn cột hiển thị" })).toBeInTheDocument();
    const order = await screen.findByRole("columnheader", { name: /^Đơn bán/ });
    expect(within(order).getByRole("button", { name: "Lọc đơn bán" })).toBeInTheDocument();
  });

  it("Sale tick 'Khách của tôi' → lệch mặc định nên gọi BE lọc khách và hiện 'Đặt lại' (BO1-4)", async () => {
    const { calls } = setup("SALES_STAFF");
    await userEvent.setup().click(await mineSwitch());
    await waitFor(() => expect(calls().at(-1)?.responsibleToMe).toBe(true));
    expect(await screen.findByRole("button", { name: "Đặt lại" })).toBeEnabled();
  });

  it("rỗng khi Sale đã bật lọc (URL responsibleToMe=true) → 'Không tìm thấy kết quả' + 'Bỏ bộ lọc' về lại mặc định (tất cả khách) (BO1-4)", async () => {
    const { calls } = setup("SALES_STAFF", "?responsibleToMe=true", {
      handler: () => progressResponse([]),
    });
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    await waitFor(() => expect(calls().at(-1)?.responsibleToMe).toBeUndefined());
    expect(await screen.findByText("Không có đơn nào đang chờ")).toBeInTheDocument();
    expectNoReset();
  });

  it("Sales Manager bật lọc (URL) → 'Đặt lại' tắt lọc (BO1-4)", async () => {
    const { calls } = setup("SALES_MANAGER", "?responsibleToMe=true");
    await screen.findByText("SO-2026-0042");
    await userEvent.setup().click(await screen.findByRole("button", { name: "Đặt lại" }));
    await waitFor(() => expect(calls().at(-1)?.responsibleToMe).toBeUndefined());
    expectNoReset();
  });

  it("lỗi BE → báo lỗi + Thử lại", async () => {
    setup("SALES_MANAGER", "", {
      handler: () => {
        throw apiError(409, "CONFLICT");
      },
    });
    expect(await screen.findByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
  });

  it("không bao giờ hiện thông tin xưởng: dòng có trường lạ workshopName vẫn không hiện", async () => {
    setup("SALES_STAFF", "", {
      handler: () =>
        progressResponse([progressRow({ workshopName: "Xưởng Bình Dương", workshopId: "w-1" })]),
    });
    await screen.findByText("SO-2026-0042");
    expect(screen.queryByText("Xưởng Bình Dương")).not.toBeInTheDocument();
  });
});
