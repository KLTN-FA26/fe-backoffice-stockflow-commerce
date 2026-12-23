import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  RECEIPT_COUNT_LABELS,
  RECEIVING_LABELS,
  STORAGE_KEYS,
  WORKSPACE_PATHS,
} from "@/constants";
import { WorkspaceWarehouseProvider } from "@/lib/workspace";

import { HCM_ID, RECEIPT_ID, apiReceipt, apiReceiptPage } from "../../__fixtures__/receipt";
import {
  RECEIPT_ROLE_PERMISSIONS as ROLES,
  mockReceiptApi,
  renderReceiptScreen,
} from "../../__fixtures__/render";
import { COLUMN_LABELS } from "../list/constants";
import { ReceivingList } from "./ReceivingList";

import type { UrlUpdateEvent } from "nuqs/adapters/testing";
import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

const L = RECEIVING_LABELS;
const HCM = { id: HCM_ID, prefix: "HCM", name: "Kho Hồ Chí Minh" };
const RETURN_ID = "7d1c2b3a-0000-4000-8000-000000000099";
const NUMBER = "GR-20261009-0001";
const DELIVERY_NOTE = COLUMN_LABELS.deliveryNote ?? "";

function renderTab(
  permissions: readonly PermissionCode[],
  page: unknown = apiReceiptPage(),
  searchParams = "",
) {
  const spies = mockReceiptApi(permissions, { "/goods-receipts": () => page });
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  renderReceiptScreen(
    // Adapter trong cùng ghi đè adapter của helper — để đọc được URL mà màn ghi ra
    <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate} hasMemory>
      <WorkspaceWarehouseProvider value={HCM}>
        <ReceivingList />
      </WorkspaceWarehouseProvider>
    </NuqsTestingAdapter>,
  );
  return { ...spies, onUrlUpdate };
}

const listCalls = (get: ReturnType<typeof renderTab>["get"]) =>
  get.mock.calls
    .filter(([url]) => url === "/goods-receipts")
    .map(([, config]) => (config as { params?: Record<string, unknown> } | undefined)?.params);

const lastUrl = (onUrlUpdate: ReturnType<typeof renderTab>["onUrlUpdate"]) =>
  onUrlUpdate.mock.calls.at(-1)?.[0].searchParams;

describe("ReceivingList — Nhận hàng trong tab theo kho (docs 03)", () => {
  it("mặc định Tất cả (đứng đầu): gửi warehouseId của kho trên URL, không gửi status, không có ô chọn kho", async () => {
    const { get } = renderTab(ROLES.warehouseStaff);
    await screen.findByRole("link", { name: NUMBER });
    expect(listCalls(get)[0]).toMatchObject({ warehouseId: HCM_ID, status: undefined });
    expect(screen.queryByRole("combobox", { name: /kho/i })).not.toBeInTheDocument();
    // "Tất cả | Đang nhận" là tab gạch chân trên bảng (backoffice-erp-ui D21); mặc định Tất cả, chưa có chip
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
      L.tabs.all,
      L.tabs.draft,
    ]);
    expect(screen.getByRole("tab", { name: L.tabs.all })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: L.tabs.draft })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(screen.getByPlaceholderText(L.searchPlaceholder)).toBeInTheDocument();
  });

  it("link chi tiết ở lại trong tab: phiếu Đơn sản xuất → receiving/{id}, phiếu hàng hoàn → receiving/returns/{id}", async () => {
    renderTab(
      ROLES.warehouseStaff,
      apiReceiptPage([
        apiReceipt(),
        apiReceipt({ id: RETURN_ID, number: "GR-RT-0001", receiptType: "RETURN" }),
      ]),
    );
    expect(await screen.findByRole("link", { name: NUMBER })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.receivingReceipt(RECEIPT_ID)),
    );
    expect(screen.getByRole("link", { name: "GR-RT-0001" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.warehouseMap.page("HCM", WORKSPACE_PATHS.receivingReturn(RETURN_ID)),
    );
  });

  it("tab Đang nhận → ?tab=draft, gửi status DRAFT, vẫn giữ kho; tab Tất cả → về mặc định", async () => {
    const user = userEvent.setup();
    const { get, onUrlUpdate } = renderTab(ROLES.warehouseStaff);
    await screen.findByRole("link", { name: NUMBER });
    await user.click(screen.getByRole("tab", { name: L.tabs.draft }));
    await waitFor(() =>
      expect(listCalls(get).at(-1)).toMatchObject({ warehouseId: HCM_ID, status: ["DRAFT"] }),
    );
    expect(lastUrl(onUrlUpdate)?.get("tab")).toBe("draft");

    await user.click(screen.getByRole("tab", { name: L.tabs.all }));
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: L.tabs.all })).toHaveAttribute(
        "aria-selected",
        "true",
      ),
    );
    expect(lastUrl(onUrlUpdate)?.has("tab")).toBe(false);
  });

  it("mở bằng ?highlight=<id phiếu> (nút của toast): phiếu đó nổi", async () => {
    renderTab(ROLES.warehouseStaff, apiReceiptPage(), `?highlight=${RECEIPT_ID}`);
    await screen.findByRole("link", { name: NUMBER });
    await waitFor(() =>
      expect(document.querySelectorAll("tr[data-row-highlight='on']")).toHaveLength(1),
    );
  });

  it("link ?tab=draft vẫn mở Đang nhận: gửi status DRAFT", async () => {
    const { get } = renderTab(ROLES.warehouseStaff, apiReceiptPage(), "?tab=draft");
    await screen.findByRole("link", { name: NUMBER });
    expect(listCalls(get)[0]).toMatchObject({ warehouseId: HCM_ID, status: ["DRAFT"] });
    expect(screen.getByRole("tab", { name: L.tabs.draft })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("link cũ ?tab=all vẫn mở Tất cả: không gửi status", async () => {
    const { get } = renderTab(ROLES.warehouseStaff, apiReceiptPage(), "?tab=all");
    await screen.findByRole("link", { name: NUMBER });
    expect(listCalls(get)[0]).toMatchObject({ warehouseId: HCM_ID, status: undefined });
    expect(screen.getByRole("tab", { name: L.tabs.all })).toHaveAttribute("aria-selected", "true");
  });

  it("Đang nhận rỗng → kho chưa có phiếu đang nhận, không phải 'không tìm thấy'", async () => {
    renderTab(ROLES.warehouseStaff, apiReceiptPage([]), "?tab=draft");
    expect(await screen.findByText(L.emptyDraftTitle)).toBeInTheDocument();
    expect(screen.getByText(L.emptyDescription)).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bỏ bộ lọc" })).not.toBeInTheDocument();
  });

  it("Tất cả rỗng → kho chưa có phiếu nhận, không phải 'không tìm thấy'", async () => {
    renderTab(ROLES.warehouseStaff, apiReceiptPage([]));
    expect(await screen.findByText(L.emptyAllTitle)).toBeInTheDocument();
    expect(screen.getByText(L.emptyDescription)).toBeInTheDocument();
    expect(screen.queryByText("Không tìm thấy kết quả")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bỏ bộ lọc" })).not.toBeInTheDocument();
  });

  it("ẩn hiện cột: tắt Phiếu giao → mất cột, chip 6/7; Số phiếu khoá; X trả lại", async () => {
    const user = userEvent.setup();
    renderTab(ROLES.warehouseStaff);
    await screen.findByRole("link", { name: NUMBER });
    const header = () => screen.queryByRole("columnheader", { name: DELIVERY_NOTE });
    expect(header()).toBeInTheDocument();
    // Chưa đổi cột → chưa có chip (thanh Cấu hình chỉ hiện khi có gì đang bật)
    expect(screen.queryByRole("button", { name: "Xoá Cột hiển thị" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    const numberOption = screen.getByRole("option", { name: COLUMN_LABELS.number });
    expect(numberOption).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByRole("option", { name: DELIVERY_NOTE }));
    expect(header()).not.toBeInTheDocument();
    // Viên "Cột hiển thị 6/7" trên thanh cấu hình (nhãn + giá trị tách phần chữ)
    expect(
      screen.getByRole("button", { name: "Xoá Cột hiển thị" }).parentElement,
    ).toHaveTextContent("6/7");
    expect(
      JSON.parse(window.localStorage.getItem(STORAGE_KEYS.adminReceivingColumns) ?? "{}"),
    ).toMatchObject({ visibleColumns: expect.not.arrayContaining(["deliveryNote"]) });

    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Xoá Cột hiển thị" }));
    expect(header()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xoá Cột hiển thị" })).not.toBeInTheDocument();
  });

  it("cột đã lưu có key lạ / thiếu cột khoá → bỏ key lạ, giữ Số phiếu", async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.adminReceivingColumns,
      JSON.stringify({ visibleColumns: ["status", "bogus"] }),
    );
    renderTab(ROLES.warehouseStaff);
    await screen.findByRole("link", { name: NUMBER });
    await waitFor(() =>
      expect(
        within(screen.getByRole("table"))
          .getAllByRole("columnheader")
          .map((cell) => cell.textContent?.trim())
          .filter(Boolean),
      ).toEqual([COLUMN_LABELS.number, COLUMN_LABELS.status, "Thao tác"]),
    );
  });

  it("ô tìm số phiếu → gửi BE search, chip 'Tìm kiếm chính'; rỗng → 'không tìm thấy' + Bỏ bộ lọc", async () => {
    const user = userEvent.setup();
    const { get } = renderTab(ROLES.warehouseStaff, apiReceiptPage([]));
    await screen.findByText(L.emptyAllTitle);
    await user.type(screen.getByPlaceholderText(L.searchPlaceholder), "GR-9");
    await waitFor(() => expect(listCalls(get).at(-1)).toMatchObject({ search: "GR-9" }));
    expect(screen.getByText(/Tìm kiếm chính/)).toBeInTheDocument();
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    await waitFor(() => expect(screen.getByPlaceholderText(L.searchPlaceholder)).toHaveValue(""));
  });

  it("lọc Loại phiếu trên header → gửi BE receiptType, có chip; X chip bỏ lọc", async () => {
    const user = userEvent.setup();
    const { get, onUrlUpdate } = renderTab(ROLES.warehouseStaff);
    await screen.findByRole("link", { name: NUMBER });
    await user.click(screen.getByRole("button", { name: "Lọc Loại phiếu" }));
    await user.click(await screen.findByRole("option", { name: "Hàng hoàn" }));
    await waitFor(() => expect(listCalls(get).at(-1)).toMatchObject({ receiptType: "RETURN" }));
    expect(lastUrl(onUrlUpdate)?.get("type")).toBe("RETURN");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: `Xoá ${L.summaryType}` }));
    await waitFor(() => expect(lastUrl(onUrlUpdate)?.has("type")).toBe(false));
  });

  it("lọc từ link ?from=…&to=… → gửi BE khoảng ngày nhận, header vẫn hiện khi rỗng", async () => {
    const { get } = renderTab(
      ROLES.warehouseStaff,
      apiReceiptPage([]),
      "?from=2026-11-01&to=2026-11-15",
    );
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(listCalls(get)[0]).toMatchObject({
      receivedFrom: "2026-10-31T17:00:00.000Z",
      receivedTo: "2026-11-15T17:00:00.000Z",
    });
    expect(screen.getByRole("columnheader", { name: /Ngày nhận/ })).toBeInTheDocument();
  });

  it("chỉ có VIEW_PAGE (thiếu READ) → không gọi API danh sách, không có toolbar", async () => {
    const { get } = renderTab(ROLES.viewOnly);
    await waitFor(() =>
      expect(get.mock.calls.some(([url]) => url === "/identity/me/permissions")).toBe(true),
    );
    expect(listCalls(get)).toHaveLength(0);
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(L.searchPlaceholder)).not.toBeInTheDocument();
  });
});

describe("ReceivingList — Lập phiếu nhập ngay tại màn nhận hàng của kho (S12-2)", () => {
  it("quản lý kho có nút 'Tạo mới' trên thanh breadcrumb, không nằm trong thanh công cụ", async () => {
    renderTab(ROLES.warehouseManager);
    const create = await screen.findByRole("button", { name: L.createAria });
    expect(document.getElementById("header-actions")).toContainElement(create);
    expect(screen.queryByRole("button", { name: RECEIPT_COUNT_LABELS.create.button })).toBeNull();
  });

  it("kho chưa có phiếu: trạng thái trống có nút 'Lập phiếu nhập', thanh breadcrumb vẫn có 'Tạo mới'", async () => {
    renderTab(ROLES.warehouseManager, apiReceiptPage([]));
    expect(await screen.findByText(L.emptyAllTitle)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: RECEIPT_COUNT_LABELS.create.button }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.createAria })).toBeInTheDocument();
  });

  it("không có goods-receipts:CREATE → không nút nào", async () => {
    renderTab(ROLES.reader);
    await screen.findByText(NUMBER);
    expect(screen.queryByRole("button", { name: RECEIPT_COUNT_LABELS.create.button })).toBeNull();
    expect(screen.queryByRole("button", { name: L.createAria })).toBeNull();
  });

  it("hộp Lập phiếu trong tab kho chỉ liệt kê Đơn sản xuất về đúng kho đó và chỉ chọn sẵn trong kho đó (không nhầm kho khác)", async () => {
    const order = (id: string, code: string, warehouseId: string) => ({
      id,
      code,
      status: "IN_PRODUCTION",
      receivingWarehouseId: warehouseId,
      sampleApprovalRequired: false,
      lines: [
        {
          id: `${id}-l`,
          sku: "SKU-A",
          cartons: 5,
          unitsPerCarton: 10,
          receivedCartons: 0,
          awaitingReceiptCartons: 0,
          remainingCartons: 5,
        },
      ],
    });
    mockReceiptApi(ROLES.warehouseManager, {
      "/goods-receipts": () => apiReceiptPage(),
      "/production-orders": (params) =>
        (params as { status?: string }).status === "IN_PRODUCTION"
          ? {
              items: [
                order("po-hcm", "PRD-HCM-1", HCM_ID),
                order("po-other", "PRD-OTHER-1", "00000000-0000-4000-8000-0000000000ff"),
              ],
            }
          : { items: [] },
    });
    const user = userEvent.setup();
    renderReceiptScreen(
      <WorkspaceWarehouseProvider value={HCM}>
        <ReceivingList />
      </WorkspaceWarehouseProvider>,
    );
    await user.click(await screen.findByRole("button", { name: L.createAria }));
    const box = await screen.findByRole("combobox", {
      name: RECEIPT_COUNT_LABELS.create.productionOrder,
    });
    // Trong tab kho HCM chỉ có một đơn của kho này → chọn sẵn đơn đó, không phải đơn kho khác
    await waitFor(() => expect(box).toHaveValue("PRD-HCM-1"));
    await user.click(box);
    expect(screen.queryByRole("option", { name: /PRD-OTHER-1/ })).toBeNull();
  });
});
