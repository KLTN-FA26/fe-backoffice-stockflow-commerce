import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RECEIVING_LABELS, UI_LABELS } from "@/constants";

import {
  PRODUCTION_ORDER_ID,
  apiHandoverReceipt,
  apiLine,
  apiPurchaseReceipt,
  apiReceipt,
  apiReceiptPage,
  cartonPackage,
} from "../__fixtures__/receipt";
import {
  RECEIPT_ROLE_PERMISSIONS as ROLES,
  bePage,
  mockReceiptApi,
  renderReceiptScreen,
} from "../__fixtures__/render";
import { STATUS_OPTIONS } from "./list/constants";
import { ReceiptList } from "./ReceiptList";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

function renderList(
  permissions: readonly PermissionCode[],
  page: unknown = apiReceiptPage(),
  searchParams = "",
) {
  const spies = mockReceiptApi(permissions, { "/goods-receipts": () => page });
  renderReceiptScreen(<ReceiptList />, searchParams);
  return spies;
}

describe("ReceiptList — danh sách phiếu nhận (BE GET /goods-receipts)", () => {
  it("cột Số thùng: phiếu bàn giao hiện đã đếm / đã bàn giao, phiếu kho tự lập hiện số đã đếm", async () => {
    const lines = [
      apiLine({ packages: [cartonPackage({ id: "c-1" }), cartonPackage({ id: "c-2" })] }),
    ];
    renderList(
      ROLES.warehouseManager,
      apiReceiptPage([
        apiHandoverReceipt({ number: "GR-HANDOVER", lines }),
        apiReceipt({ id: "gr-own", number: "GR-OWN", lines }),
      ]),
    );
    const rowOf = async (number: string) =>
      (await screen.findByRole("link", { name: number })).closest("tr") as HTMLElement;
    expect(within(await rowOf("GR-HANDOVER")).getByText("2/9")).toBeInTheDocument();
    expect(within(await rowOf("GR-OWN")).getByText("2")).toBeInTheDocument();
  });

  it("hiện phiếu kèm Đơn sản xuất + xưởng; không gọi API mua hàng, không có nút tạo theo PO", async () => {
    const { get } = renderList(ROLES.warehouseManager);
    expect(await screen.findByRole("link", { name: "GR-20261009-0001" })).toBeInTheDocument();
    expect(screen.getByText("PO-HCM-0007")).toBeInTheDocument();
    expect(screen.getByText("Xưởng Ánh Dương")).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/purchase-orders")).toBe(false);
    expect(get.mock.calls.some(([url]) => url === "/suppliers")).toBe(false);
    expect(screen.queryByRole("link", { name: /Tạo phiếu nhận/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /không có PO/ })).not.toBeInTheDocument();
  });

  it("phiếu mua hàng cũ hiện loại 'Mua hàng (cũ)', cột Đơn sản xuất trống", async () => {
    renderList(ROLES.warehouseStaff, apiReceiptPage([apiPurchaseReceipt()]));
    await screen.findByRole("link", { name: "GR-20261009-0001" });
    expect(screen.getByText(UI_LABELS.receipt.receiptType.PURCHASE)).toBeInTheDocument();
    expect(screen.queryByText("PO-HCM-0007")).not.toBeInTheDocument();
  });

  it("filter trên URL → gửi đúng tham số BE (status mã BE, ngày theo giờ VN, Đơn sản xuất)", async () => {
    const { get } = renderList(
      ROLES.reader,
      apiReceiptPage(),
      `?status=In+Putaway&from=2026-10-01&to=2026-10-09&productionOrder=${PRODUCTION_ORDER_ID}&sort=receivedAt,asc`,
    );
    await screen.findByRole("link", { name: "GR-20261009-0001" });
    const call = get.mock.calls.find(([url]) => url === "/goods-receipts");
    const params = call?.[1]?.params as Record<string, unknown>;
    expect(params).toMatchObject({
      page: 0,
      status: ["IN_PUTAWAY"],
      productionOrderId: PRODUCTION_ORDER_ID,
      receivedFrom: "2026-09-30T17:00:00.000Z",
      receivedTo: "2026-10-09T17:00:00.000Z",
      sort: "receivedAt,asc",
    });
    expect(params).not.toHaveProperty("purchaseOrderId");
    expect(params).not.toHaveProperty("withoutPo");
    expect(screen.getByRole("button", { name: "Bỏ lọc Đơn sản xuất" })).toBeInTheDocument();
    // Chip lọc hiện mã Đơn sản xuất (cùng ô của bảng); id trên URL không hiện ở đâu
    expect(screen.getAllByText("PO-HCM-0007")).toHaveLength(2);
    expect(screen.queryByText(PRODUCTION_ORDER_ID)).not.toBeInTheDocument();
  });

  it("lọc theo Đơn sản xuất không khớp, không tra được mã đơn → chip chữ chung, không hiện id (B17b)", async () => {
    renderList(ROLES.reader, bePage([]), `?productionOrder=${PRODUCTION_ORDER_ID}`);
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByText(UI_LABELS.receipt.productionOrderUnknown)).toBeInTheDocument();
    expect(screen.queryByText(PRODUCTION_ORDER_ID)).not.toBeInTheDocument();
  });

  it("chưa có phiếu → EmptyState 'Chưa có phiếu nhận' không có nút tạo", async () => {
    renderList(ROLES.warehouseManager, bePage([]));
    expect(await screen.findByText("Chưa có phiếu nhận")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Tạo phiếu nhận/ })).not.toBeInTheDocument();
  });

  it("lọc không ra kết quả → 'Không tìm thấy kết quả' + nút Bỏ bộ lọc", async () => {
    renderList(ROLES.warehouseManager, bePage([]), "?status=Closed");
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bỏ bộ lọc" })).toBeInTheDocument();
  });

  it("có VIEW_PAGE nhưng thiếu READ → báo không có quyền xem dữ liệu, không gọi API", async () => {
    const { get } = renderList(ROLES.viewOnly);
    expect(await screen.findByText("Bạn không có quyền xem dữ liệu")).toBeInTheDocument();
    await waitFor(() =>
      expect(get.mock.calls.some(([url]) => url === "/goods-receipts")).toBe(false),
    );
  });

  it("thiếu VIEW_PAGE → chặn route", async () => {
    renderList([]);
    expect(await screen.findByText("Bạn không có quyền")).toBeInTheDocument();
  });

  it("phiếu đang cất hiện badge trạng thái tiếng Việt", async () => {
    renderList(ROLES.reader, apiReceiptPage([apiReceipt({ status: "IN_PUTAWAY" })]));
    expect(await screen.findByText("Đang cất")).toBeInTheDocument();
  });

  it("bộ lọc trạng thái chỉ có 4 trạng thái docs 03 §5 (không Confirmed / Pending Approval / In QC)", () => {
    expect(STATUS_OPTIONS.map((o) => o.value)).toEqual([
      "Draft",
      "In Putaway",
      "Closed",
      "Cancelled",
    ]);
  });

  it("khoảng ngày ngược (từ > đến) → cảnh báo ngay dưới bộ lọc", async () => {
    renderList(ROLES.warehouseManager, apiReceiptPage([]), "?from=2026-10-09&to=2026-10-01");
    expect(await screen.findByText(/Ngày bắt đầu sau ngày kết thúc/)).toBeInTheDocument();
  });

  it("nút 'Tạo mới' nằm trên thanh breadcrumb, không còn nút lập phiếu trong toolbar", async () => {
    renderList(ROLES.warehouseManager);
    const create = await screen.findByRole("button", { name: RECEIVING_LABELS.createAria });
    expect(document.getElementById("header-actions")).toContainElement(create);
    expect(screen.queryByRole("button", { name: "Lập phiếu nhập" })).not.toBeInTheDocument();
  });

  it("lọc trạng thái trên header cột gửi đúng `status` BE", async () => {
    const user = userEvent.setup();
    const { get } = renderList(ROLES.reader);
    await screen.findByRole("link", { name: "GR-20261009-0001" });
    const header = screen.getByRole("columnheader", { name: /Trạng thái/ });
    await user.click(within(header).getByRole("button", { name: "Lọc trạng thái" }));
    await user.click(await screen.findByRole("option", { name: "Đang cất" }));
    await waitFor(() => {
      const last = get.mock.calls.filter(([url]) => url === "/goods-receipts").at(-1)?.[1] as
        { params?: Record<string, unknown> } | undefined;
      expect(last?.params).toMatchObject({ status: ["IN_PUTAWAY"] });
    });
  });

  it("lọc ngày nhận nằm trên header cột, không còn hàng lọc riêng dưới toolbar", async () => {
    renderList(ROLES.reader);
    await screen.findByRole("link", { name: "GR-20261009-0001" });
    expect(screen.getByRole("button", { name: "Lọc ngày nhận" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Ngày nhận từ")).not.toBeInTheDocument();
  });

  it("lọc từ link không khớp → header bảng vẫn hiện, 'Bỏ bộ lọc' trả lại dòng", async () => {
    const user = userEvent.setup();
    const spies = mockReceiptApi(ROLES.reader, {
      "/goods-receipts": (params) =>
        (params as { status?: string[] }).status?.length ? bePage([]) : apiReceiptPage(),
    });
    renderReceiptScreen(<ReceiptList />, "?status=Closed");
    expect(await screen.findByText("Không tìm thấy kết quả")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Số phiếu/ })).toBeInTheDocument();
    const header = screen.getByRole("columnheader", { name: /Trạng thái/ });
    expect(within(header).getByRole("button", { name: "Lọc trạng thái" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ bộ lọc" }));
    expect(await screen.findByRole("link", { name: "GR-20261009-0001" })).toBeInTheDocument();
    expect(spies.get).toHaveBeenCalled();
  });

  it("lọc theo Đơn sản xuất không phiếu nào khớp, có quyền xem đơn → chip hiện mã đơn, không hiện id", async () => {
    mockReceiptApi(ROLES.warehouseManager, {
      "/goods-receipts": () => bePage([]),
      [`/production-orders/${PRODUCTION_ORDER_ID}`]: () => ({
        id: PRODUCTION_ORDER_ID,
        code: "PRD-20261124-7078",
        status: "IN_PRODUCTION",
        receivingWarehouseId: "wh-1",
        sampleApprovalRequired: false,
      }),
    });
    renderReceiptScreen(<ReceiptList />, `?productionOrder=${PRODUCTION_ORDER_ID}`);
    // Hai lần gọi nối nhau (danh sách rỗng → tra đơn theo id) — chạy cùng các file khác có thể quá 1s mặc định
    expect(await screen.findByText("PRD-20261124-7078", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText(PRODUCTION_ORDER_ID)).not.toBeInTheDocument();
  });
});
