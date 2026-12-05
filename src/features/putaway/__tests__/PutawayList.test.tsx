import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PUTAWAY_LABELS, PUTAWAY_TRIP_LABELS, STORAGE_KEYS } from "@/constants";
import { PERMISSION_UI } from "@/constants/permissions";
import { WorkspaceWarehouseProvider } from "@/lib/workspace";
import { api } from "@/lib/api/client";
import { mockApi, renderScreen } from "@/test/api-screen";
import { openRowMenu } from "@/test/ui-actions";

import { PutawayList } from "../components/PutawayList";
import { task } from "./fixtures";
import { trip } from "./trip-fixtures";

import type { PermissionCode } from "@/lib/auth";
import type { TestRole } from "@/test/api-screen";
import type { PutawayTask } from "../types";

const push = vi.fn();
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push, replace: vi.fn(), prefetch: vi.fn() }),
}));

const L = PUTAWAY_LABELS;
const HCM = { id: "wh-1", prefix: "HCM", name: "Kho Hồ Chí Minh" };

const page = <T,>(items: T[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

const ROWS = [
  task({ id: "t-3", lpn: "LPN-3", sku: "SKU-RED", lotNumber: "LOT-X" }),
  task({ id: "t-1", lpn: "LPN-1", sku: "SKU-BLUE", lotNumber: "LOT-Y" }),
  task({
    id: "t-2",
    lpn: "LPN-2",
    sku: "SKU-RED",
    lotNumber: "LOT-X",
    source: "QUARANTINE_RELEASE",
    goodsReceiptId: null,
  }),
];

function setup({
  role = "WAREHOUSE_STAFF" as TestRole,
  search = "",
  rows = ROWS,
  extra = [],
  currentTrip = null,
}: {
  role?: TestRole;
  search?: string;
  rows?: PutawayTask[];
  extra?: PermissionCode[];
  currentTrip?: unknown;
} = {}) {
  const spies = mockApi(
    role,
    {
      get: {
        "/putaway-tasks": () => page(rows),
        "/putaway-trips/current": () => currentTrip,
      },
    },
    { extra },
  );
  renderScreen(
    <WorkspaceWarehouseProvider value={HCM}>
      <PutawayList />
    </WorkspaceWarehouseProvider>,
    role,
    search,
  );
  return spies;
}

type Spies = ReturnType<typeof setup>;
const taskCalls = ({ get }: Spies) => get.mock.calls.filter(([url]) => url === "/putaway-tasks");
const lpnCells = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    // Cột đầu có thể là ô chọn (in phiếu / xếp lên chuyến) — lấy ô có link LPN
    .map((row) => within(row).getAllByRole("link")[0]?.textContent);

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  push.mockReset();
});

describe("PutawayList (docs 05 §4.2)", () => {
  it("kho của tab → gửi warehouseId, một trang 200 dòng; dòng giữ đúng thứ tự BE (không sắp lại theo LPN)", async () => {
    const spies = setup();
    expect(await screen.findByText("LPN-1")).toBeInTheDocument();
    expect(taskCalls(spies).at(-1)?.[1]).toMatchObject({
      params: { page: 0, size: 200, warehouseId: "wh-1" },
    });
    // ROWS là thứ tự BE trả: LPN-3, LPN-1, LPN-2
    expect(lpnCells()).toEqual(["LPN-3", "LPN-1", "LPN-2"]);
  });

  it("mở bằng ?highlight=<id nhiệm vụ> (nút của toast): nhiệm vụ đó nổi, dòng khác không", async () => {
    setup({ search: "?highlight=t-1" });
    await screen.findByText("LPN-1");
    await waitFor(() =>
      expect(document.querySelectorAll("tr[data-row-highlight='on']")).toHaveLength(1),
    );
    const row = document.querySelector("tr[data-row-highlight='on']") as HTMLElement;
    expect(within(row).getByText("LPN-1")).toBeInTheDocument();
  });

  it("không còn ô chọn kho trong màn (kho chọn một lần ở tab)", async () => {
    setup();
    await screen.findByText("LPN-1");
    expect(screen.queryByRole("combobox", { name: "Kho" })).not.toBeInTheDocument();
    expect(screen.queryByText("Kho")).not.toBeInTheDocument();
  });

  it("link thùng và nút chuyến cất hàng ở lại trong kho của tab", async () => {
    setup();
    await screen.findByText("LPN-1");
    expect(screen.getByRole("link", { name: "LPN-1" })).toHaveAttribute(
      "href",
      "/admin/warehouse-map/HCM/putaway/t-1",
    );
    // Chưa có chuyến → nút mở chuyến ngay (không còn trang thẻ "Mở chuyến" riêng)
    expect(
      await screen.findByRole("button", { name: PUTAWAY_TRIP_LABELS.openAction }),
    ).toBeEnabled();
  });

  it("đang có chuyến mở → nút thành link 'Chuyến đang mở' vào chuyến, nói phải đóng mới tạo mới", async () => {
    setup({ currentTrip: trip({ warehouseId: "wh-1" }) });
    await screen.findByText("LPN-1");
    const link = await screen.findByRole("link", {
      name: new RegExp(PUTAWAY_TRIP_LABELS.openActive),
    });
    expect(link).toHaveAttribute("href", "/admin/warehouse-map/HCM/putaway/trip");
    expect(link).toHaveAttribute("title", PUTAWAY_TRIP_LABELS.openActiveHint);
  });

  it("chọn thùng rồi bấm → mở chuyến và xếp lần lượt từng LPN đã chọn lên xe", async () => {
    const user = userEvent.setup();
    const opened = trip({ id: "trip-9", warehouseId: "wh-1" });
    const spies = mockApi("WAREHOUSE_STAFF", {
      get: {
        "/putaway-tasks": () => page(ROWS),
        "/putaway-trips/current": () => null,
      },
      post: {
        "/putaway-trips": () => opened,
        "/putaway-trips/trip-9/cartons": () => opened,
      },
    });
    renderScreen(
      <WorkspaceWarehouseProvider value={HCM}>
        <PutawayList />
      </WorkspaceWarehouseProvider>,
      "WAREHOUSE_STAFF",
    );
    await screen.findByText("LPN-1");
    await user.click(screen.getByRole("checkbox", { name: "Chọn t-1" }));
    await user.click(screen.getByRole("checkbox", { name: "Chọn t-3" }));
    await user.click(screen.getByRole("button", { name: PUTAWAY_TRIP_LABELS.openWith(2) }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/admin/warehouse-map/HCM/putaway/trips/trip-9"),
    );
    const loads = spies.post.mock.calls.filter(([url]) => url === "/putaway-trips/trip-9/cartons");
    expect(loads.map(([, body]) => body)).toEqual([{ lpn: "LPN-1" }, { lpn: "LPN-3" }]);
  });

  it("?receipt= (từ phiếu nhận) gửi receiptId thay kho", async () => {
    const spies = setup({ search: "?receipt=gr-9" });
    await screen.findByText("LPN-1");
    const config = taskCalls(spies).at(-1)?.[1];
    expect(config).toMatchObject({ params: { page: 0, size: 200, receiptId: "gr-9" } });
    expect(config).not.toHaveProperty("params.warehouseId");
  });

  it("kho không còn thùng chờ cất → EmptyState riêng (khác lọc không ra)", async () => {
    setup({ rows: [] });
    expect(await screen.findByText(L.empty.none.title)).toBeInTheDocument();
  });

  it('?receipt= mà phiếu không còn nhiệm vụ → "lọc không ra" kèm Bỏ bộ lọc (không phải kho trống)', async () => {
    setup({ search: "?receipt=gr-9", rows: [] });
    expect(await screen.findByText(L.empty.noMatch.title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.empty.noMatch.clear })).toBeInTheDocument();
    expect(screen.queryByText(L.empty.none.title)).not.toBeInTheDocument();
  });

  it("search chính lọc trên dòng đã tải, không gọi lại API; không ra → Bỏ bộ lọc", async () => {
    const user = userEvent.setup();
    const spies = setup();
    await screen.findByText("LPN-1");
    const calls = taskCalls(spies).length;
    await user.type(screen.getByRole("textbox", { name: L.searchPlaceholder }), "sku-red");
    await waitFor(() => expect(lpnCells()).toEqual(["LPN-3", "LPN-2"]));
    await user.type(screen.getByRole("textbox", { name: L.searchPlaceholder }), "-x");
    expect(await screen.findByText(L.empty.noMatch.title)).toBeInTheDocument();
    expect(taskCalls(spies)).toHaveLength(calls);
    await user.click(screen.getByRole("button", { name: L.empty.noMatch.clear }));
    await waitFor(() => expect(lpnCells()).toHaveLength(3));
  });

  it("không còn ô lọc trên header cột và tham số cột cũ trong URL bị bỏ qua (S01-5)", async () => {
    setup({ search: "?sku=blue" });
    await screen.findByText("LPN-1");
    expect(lpnCells()).toHaveLength(3);
    expect(screen.queryByText(/Search trong cột/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tìm trong cột/ })).not.toBeInTheDocument();
  });

  it("nguồn phiếu nhập là link sang phiếu; giải phóng cách ly là chữ", async () => {
    setup();
    await screen.findByText("LPN-1");
    expect(screen.getAllByRole("link", { name: L.source.RECEIPT })[0]).toHaveAttribute(
      "href",
      "/admin/receipts/gr-1",
    );
    expect(screen.getByText(L.source.QUARANTINE_RELEASE)).toBeInTheDocument();
  });

  it("config đã lưu có cột lạ / thiếu cột khoá → bỏ cột lạ, giữ LPN", async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.adminPutawayConfig,
      JSON.stringify({ visibleColumns: ["sku", "ghost"] }),
    );
    setup();
    await screen.findByText("LPN-1");
    expect(screen.getByRole("columnheader", { name: /LPN/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /SKU/ })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /^Lô/ })).not.toBeInTheDocument();
    expect(screen.getByText(/2\/7/)).toBeInTheDocument();
  });

  it("vai trò không có quyền cất hàng → báo không có quyền, không gọi API", async () => {
    const spies = setup({ role: "QC_STAFF" });
    expect(await screen.findByText(PERMISSION_UI.deniedTitle)).toBeInTheDocument();
    expect(taskCalls(spies)).toHaveLength(0);
  });

  it("danh sách không còn ô quét LPN riêng — mở thùng qua mã LPN / menu của dòng", async () => {
    setup();
    await screen.findByText("LPN-1");
    expect(screen.queryByRole("textbox", { name: /quét/i })).not.toBeInTheDocument();
  });

  it("thao tác của dòng gom vào một menu '⋯': đang chờ cất → 'Cất thùng', đã xong → 'Xem chi tiết'; không nút rời", async () => {
    const user = userEvent.setup();
    setup({
      rows: [
        task({ id: "t-1", lpn: "LPN-1" }),
        task({ id: "t-2", lpn: "LPN-2", status: "DONE", left: 0 }),
      ],
    });
    await screen.findByText("LPN-1");
    const rowOf = (lpn: string) => screen.getByText(lpn).closest("tr") as HTMLElement;
    // Không còn nút / liên kết "Cất", "Xem" nằm rời trong ô: chỉ có nút "⋯" của dòng
    expect(within(rowOf("LPN-1")).queryByRole("link", { name: /^Cất thùng/ })).toBeNull();
    const trigger = within(rowOf("LPN-1")).getByRole("button", { name: /^Thao tác — LPN-1/ });
    // Máy tính bảng ở kho: nút "⋯" 44px khi màn cảm ứng
    expect(trigger).toHaveClass("pointer-coarse:size-11");

    const menu = await openRowMenu(user, rowOf("LPN-1"));
    expect(within(menu).getByRole("link", { name: "Cất thùng" })).toHaveAttribute(
      "href",
      expect.stringContaining("/putaway/t-1"),
    );
    await user.keyboard("{Escape}");

    const doneMenu = await openRowMenu(user, rowOf("LPN-2"));
    expect(within(doneMenu).getByRole("link", { name: "Xem chi tiết" })).toHaveAttribute(
      "href",
      expect.stringContaining("/putaway/t-2"),
    );
  });

  it("in phiếu cất hàng: chọn thùng ở cột đầu → nút đếm số thùng, gửi đúng LPN tới lpn-list", async () => {
    const user = userEvent.setup();
    setup({ extra: ["inventory-stock-packages:CREATE"] });
    URL.createObjectURL = vi.fn(() => "blob:lpn-list");
    URL.revokeObjectURL = vi.fn();
    // Tab giả: jsdom không mở tab thật — chỉ cần các field hook dùng
    const tab = { closed: false, close: vi.fn(), document: { title: "" }, location: { href: "" } };
    const openSpy = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: new Blob(["%PDF"]),
      headers: {},
    });
    await screen.findByText("LPN-2");
    expect(screen.getByRole("button", { name: L.lpnList.action })).toBeEnabled();
    const row = screen.getAllByRole("row").find((r) => within(r).queryByText("LPN-2"));
    if (!row) throw new Error("thiếu dòng LPN-2");
    await user.click(within(row).getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: L.lpnList.actionSelected(1) }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/inventory/stock-packages/lpn-list",
        { lpns: ["LPN-2"] },
        expect.objectContaining({ responseType: "blob" }),
      ),
    );
    // Tab mới mở ngay lúc bấm (không bị chặn popup), file xong thì tab đi tới PDF
    await waitFor(() => expect(tab.location.href).toBe("blob:lpn-list"));
    expect(openSpy).toHaveBeenCalledWith("", "_blank");
    openSpy.mockRestore();
  });

  it("in phiếu cất hàng lỗi → đóng tab mới, toast câu tiếng Việt", async () => {
    const user = userEvent.setup();
    setup({ extra: ["inventory-stock-packages:CREATE"] });
    const tab = { closed: false, close: vi.fn(), document: { title: "" }, location: { href: "" } };
    const openSpy = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    vi.spyOn(api, "post").mockRejectedValue(new Error("boom"));
    await screen.findByText("LPN-2");
    await user.click(screen.getByRole("button", { name: L.lpnList.action }));
    await waitFor(() => expect(tab.close).toHaveBeenCalled());
    openSpy.mockRestore();
  });

  it("không có quyền in nhãn / phiếu (stock-packages:CREATE) → không có nút in; cột chọn vẫn có để xếp lên chuyến", async () => {
    setup();
    await screen.findByText("LPN-1");
    expect(screen.queryByRole("button", { name: L.lpnList.action })).toBeNull();
    expect(screen.queryAllByRole("checkbox").length).toBeGreaterThan(0);
  });
});
