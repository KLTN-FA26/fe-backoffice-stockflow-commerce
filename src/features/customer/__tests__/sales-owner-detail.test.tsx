import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, bePage, renderScreen } from "@/test/api-screen";
import { agentsOf, mockSalesOwnerApi, workloadRow } from "@/test/sales-owner-screen";
import { pickOption } from "@/test/ui-actions";

import { CustomerDetail } from "../components/CustomerDetail";

import type { RouteTable } from "@/test/api-screen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => vi.restoreAllMocks());

const customer = {
  customerId: "c-1",
  fullName: "Công ty Bao Bì Xanh",
  email: "mua@xanh.example.com",
  status: "ACTIVE",
  version: 0,
  createdAt: "2026-10-14T02:00:00Z",
};
const owner = (extra: Record<string, unknown> = {}) => ({
  customerId: "c-1",
  salesOwnerId: "s-a",
  salesOwnerName: "Sale An",
  active: true,
  state: "ASSIGNED",
  since: "2026-11-01T02:00:00Z",
  version: 3,
  ...extra,
});
const WORKLOAD = [
  workloadRow("s-a", "Sale An"),
  workloadRow("s-b", "Sale Bình", { paused: true }),
  workloadRow("s-c", "Sale Chi", {
    onLeave: true,
    coverName: "Sale Bình",
    coverUntil: "2026-12-05",
  }),
];

function get(extra: RouteTable = {}, ownerDto: unknown = owner()): RouteTable {
  return {
    "/customers/c-1": () => customer,
    "/customers/c-1/status-history": () => [],
    "/customers/c-1/sales-owner": () => ownerDto,
    "/customers/c-1/sales-owner-history": () => bePage([]),
    "/customers/sales-agents": () => agentsOf(WORKLOAD),
    "/sales/workload": () => WORKLOAD,
    ...extra,
  };
}

/** Dòng dưới tên khách, nơi "Sale phụ trách" là ô đầu. */
const summary = () => screen.findByLabelText("Phụ trách và công nợ");
const HISTORY = "Lịch sử phụ trách";
const openProfile = async () => userEvent.click(await screen.findByRole("tab", { name: "Hồ sơ" }));

describe("Trang khách — Sale phụ trách ở đầu trang (sales-owner, hợp đồng 'FE screens')", () => {
  it("SALES_STAFF (READ): tên, từ ngày, người đang lo thay; KHÔNG có nút đổi (BR-S01)", async () => {
    mockSalesOwnerApi("SALES_STAFF", {
      get: get({}, owner({ cover: { userId: "s-b", name: "Sale Bình", until: "2026-12-05" } })),
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    const line = await summary();
    expect(await within(line).findByText("Sale An")).toBeInTheDocument();
    expect(within(line).getByText("từ 01/11/2026")).toBeInTheDocument();
    expect(screen.getByText(/Đang có Sale Bình lo thay tới 05\/12\/2026/)).toBeInTheDocument();
    expect(within(line).queryByRole("button", { name: /người phụ trách/ })).toBeNull();
  });

  it("NEEDS_ASSIGNMENT: nhãn 'Cần giao người phụ trách' + người cũ (BR-S08); UNASSIGNED: 'Chưa có người phụ trách'", async () => {
    mockSalesOwnerApi("SALES_STAFF", {
      get: get({}, owner({ state: "NEEDS_ASSIGNMENT", active: false })),
    });
    const view = renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    const line = await summary();
    expect(await within(line).findByText("Cần giao người phụ trách")).toBeInTheDocument();
    expect(within(line).getByText("Người cũ")).toBeInTheDocument();
    expect(within(line).getByText("Sale An")).toBeInTheDocument();
    view.unmount();
    vi.restoreAllMocks();
    mockSalesOwnerApi("SALES_STAFF", {
      get: get(
        {},
        owner({ state: "UNASSIGNED", salesOwnerId: undefined, salesOwnerName: undefined }),
      ),
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    expect(await within(await summary()).findByText("Chưa có người phụ trách")).toBeInTheDocument();
  });

  it("khách của Sale khác (BR-S12): ẩn tab Xin giá, BE không trả yêu cầu và dự án cho người này", async () => {
    mockSalesOwnerApi("SALES_STAFF", { get: get() });
    const view = renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    await within(await summary()).findByText("Sale An");
    await waitFor(() => expect(screen.queryByRole("tab", { name: "Xin giá" })).toBeNull());
    expect(screen.getByRole("tab", { name: "Báo giá" })).toBeInTheDocument();
    view.unmount();
    vi.restoreAllMocks();
    // Khách chưa có ai phụ trách: ai cũng làm được, tab còn đó
    mockSalesOwnerApi("SALES_STAFF", {
      get: get(
        {},
        owner({ state: "UNASSIGNED", salesOwnerId: undefined, salesOwnerName: undefined }),
      ),
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    await within(await summary()).findByText("Chưa có người phụ trách");
    expect(screen.getByRole("tab", { name: "Xin giá" })).toBeInTheDocument();
  });

  it("không có customer-sales-owners:READ → không ô, không lịch sử, không gọi API mới", async () => {
    const api = mockSalesOwnerApi("SALES_STAFF", { get: get() }, []);
    renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    await screen.findByRole("heading", { name: "Công ty Bao Bì Xanh" });
    expect(screen.queryByText("Sale phụ trách")).toBeNull();
    await openProfile();
    expect(await screen.findByRole("button", { name: "Lịch sử trạng thái" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: HISTORY })).toBeNull();
    expect(api.get.mock.calls.some((c) => c[0] === "/customers/c-1/sales-owner")).toBe(false);
  });

  it("BE chưa có endpoint (404) → ẩn ô và lịch sử, trang vẫn hiện", async () => {
    mockSalesOwnerApi("SALES_MANAGER", {
      get: get({
        "/customers/c-1/sales-owner": () => {
          throw apiError(404, "NOT_FOUND");
        },
      }),
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_MANAGER");
    await screen.findByRole("heading", { name: "Công ty Bao Bì Xanh" });
    await waitFor(() => expect(screen.queryByText("Sale phụ trách")).toBeNull());
    await openProfile();
    expect(await screen.findByRole("button", { name: "Lịch sử trạng thái" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: HISTORY })).toBeNull();
  });

  it("'Lịch sử phụ trách' đóng sẵn trong tab Hồ sơ; mở ra là bảng từ → sang, lý do, người đổi, phân trang server", async () => {
    const api = mockSalesOwnerApi("SALES_STAFF", {
      get: get({
        "/customers/c-1/sales-owner-history": () =>
          bePage([
            {
              id: "h-1",
              fromName: "Sale Cũ",
              toName: "Sale An",
              reason: "STAFF_LEFT",
              note: "Bàn giao",
              changedByName: "Quản lý Hà",
              changedAt: "2026-11-01T02:00:00Z",
            },
          ]),
      }),
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF");
    await openProfile();
    const history = await screen.findByRole("button", { name: HISTORY });
    expect(api.get.mock.calls.some((c) => c[0] === "/customers/c-1/sales-owner-history")).toBe(
      false,
    );
    await userEvent.click(history);
    expect(await screen.findByText("Sale nghỉ việc")).toBeInTheDocument();
    expect(screen.getByText("Quản lý Hà")).toBeInTheDocument();
    const call = api.get.mock.calls.find((c) => c[0] === "/customers/c-1/sales-owner-history");
    expect((call?.[1] as { params: Record<string, number> }).params).toEqual({ page: 0, size: 10 });
  });
});

it("địa chỉ cũ ?tab=owners mở sẵn 'Lịch sử phụ trách'", async () => {
  mockSalesOwnerApi("SALES_STAFF", { get: get() });
  renderScreen(<CustomerDetail id="c-1" />, "SALES_STAFF", "?tab=owners");
  expect(
    await screen.findByText("Chưa có lần giao / đổi người phụ trách nào."),
  ).toBeInTheDocument();
});

describe("Hộp 'Đổi người phụ trách' (BR-S01, BR-S03, BR-S04, D3, ca #15)", () => {
  async function openDialog(put: RouteTable = {}) {
    const api = mockSalesOwnerApi("SALES_MANAGER", { get: get(), put });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_MANAGER");
    await userEvent.click(await screen.findByRole("button", { name: /Đổi người phụ trách/ }));
    const dialog = await screen.findByRole("dialog");
    return { api, dialog };
  }

  it("danh sách Sale hiện tạm dừng / đang nghỉ (tới ngày nào)", async () => {
    const { dialog } = await openDialog();
    await userEvent.click(within(dialog).getByRole("combobox", { name: /Sale phụ trách mới/ }));
    expect(
      await screen.findByRole("option", { name: "Sale Bình · tạm dừng nhận khách" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Sale Chi · đang nghỉ tới 05/12/2026" }),
    ).toBeInTheDocument();
  });

  it("D42: chỉ Sale giao được (GET /customers/sales-agents) — người chỉ có trên bảng tải không được chọn", async () => {
    const api = mockSalesOwnerApi("SALES_MANAGER", {
      get: get({ "/customers/sales-agents": () => agentsOf(WORKLOAD.slice(0, 2)) }),
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_MANAGER");
    await userEvent.click(await screen.findByRole("button", { name: /Đổi người phụ trách/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("combobox", { name: /Sale phụ trách mới/ }));
    expect(await screen.findByRole("option", { name: /^Sale Bình/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /^Sale Chi/ })).toBeNull();
    expect(api.get.mock.calls.some((c) => c[0] === "/sales/workload")).toBe(false);
  });

  it("D42 dự phòng: BE chưa có sales-agents (404) → bảng tải, kèm ai lo thay", async () => {
    mockSalesOwnerApi("SALES_MANAGER", {
      get: get({
        "/customers/sales-agents": () => {
          throw apiError(404, "NOT_FOUND");
        },
      }),
    });
    renderScreen(<CustomerDetail id="c-1" />, "SALES_MANAGER");
    await userEvent.click(await screen.findByRole("button", { name: /Đổi người phụ trách/ }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("combobox", { name: /Sale phụ trách mới/ }));
    expect(
      await screen.findByRole("option", { name: "Sale Chi · đang nghỉ (Sale Bình lo thay)" }),
    ).toBeInTheDocument();
  });

  it("BR-S03: bắt buộc chọn Sale và lý do; 'Khác' phải ghi chú; chọn lại chính người đang phụ trách bị chặn", async () => {
    const { api, dialog } = await openDialog();
    const user = userEvent.setup();
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    expect(await within(dialog).findByText("Chọn Sale phụ trách mới")).toBeInTheDocument();
    expect(within(dialog).getByText("Chọn lý do")).toBeInTheDocument();
    await pickOption(user, /Sale phụ trách mới/, "Sale An");
    await pickOption(user, /Lý do/, "Khác");
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    expect(await within(dialog).findByText("Ghi rõ lý do khi chọn “Khác”")).toBeInTheDocument();
    expect(within(dialog).getByText("Khách đang do Sale này phụ trách.")).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("gửi {salesOwnerId, reason, note, notifyCustomer, version}; bỏ chọn báo khách → false", async () => {
    const { api, dialog } = await openDialog({ "/customers/c-1/sales-owner": () => owner() });
    const user = userEvent.setup();
    await pickOption(user, /Sale phụ trách mới/, /^Sale Bình/);
    await pickOption(user, /Lý do/, "Chia lại tải");
    await user.type(within(dialog).getByLabelText("Ghi chú"), "Cân tải tháng 12");
    await user.click(within(dialog).getByRole("checkbox", { name: /Báo cho khách/ }));
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/customers/c-1/sales-owner", {
        salesOwnerId: "s-b",
        reason: "WORKLOAD",
        note: "Cân tải tháng 12",
        notifyCustomer: false,
        version: 3,
      }),
    );
  });

  it("ca #15: SALES_OWNER_VERSION_CONFLICT → câu tiếng Việt trong hộp, tải lại người phụ trách", async () => {
    const { api, dialog } = await openDialog({
      "/customers/c-1/sales-owner": () => {
        throw apiError(409, "SALES_OWNER_VERSION_CONFLICT");
      },
    });
    const user = userEvent.setup();
    const reads = () =>
      api.get.mock.calls.filter((c) => c[0] === "/customers/c-1/sales-owner").length;
    await pickOption(user, /Sale phụ trách mới/, /^Sale Bình/);
    await pickOption(user, /Lý do/, "Chia lại tải");
    const before = reads();
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    expect(
      await within(dialog).findByText(/Người khác vừa đổi người phụ trách/),
    ).toBeInTheDocument();
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
  });

  it("SALES_OWNER_NOT_ASSIGNABLE (BR-S04) → câu tiếng Việt", async () => {
    const { dialog } = await openDialog({
      "/customers/c-1/sales-owner": () => {
        throw apiError(422, "SALES_OWNER_NOT_ASSIGNABLE");
      },
    });
    const user = userEvent.setup();
    await pickOption(user, /Sale phụ trách mới/, /^Sale Bình/);
    await pickOption(user, /Lý do/, "Đổi khu vực");
    await user.click(within(dialog).getByRole("button", { name: "Lưu" }));
    expect(await within(dialog).findByText(/không phải Sale đang làm/)).toBeInTheDocument();
  });
});
