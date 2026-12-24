import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DELAY_ALERT_LABELS, GOODS_RECEIPT_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";

import {
  bePage,
  COORDINATOR_ID,
  MANAGER_ID,
  PRODUCTION_ACTORS,
  productionOrder,
  workshopDto,
} from "../__fixtures__/production-order";
import { sampleRounds } from "../__fixtures__/sample-rounds";
import { ProductionOrderDetail } from "../components/ProductionOrderDetail";

import type { ProductionOrder } from "../types";
import type { PermissionCode } from "@/lib/auth";

import { pickDate } from "@/test/date-picker";

const A = PRODUCTION_LABELS.actions;
const D = PRODUCTION_LABELS.dialogs;
const ID = productionOrder().id;
const URL = `/production-orders/${ID}`;
// Ngày dự kiến không được ở quá khứ — lấy ngày 15 của năm sau
const EXPECTED = `${new Date().getFullYear() + 1}-01-15`;

function setup(
  order: ProductionOrder,
  permissions: readonly PermissionCode[],
  userId: string,
  alerts: unknown[] = [],
) {
  const apiSpies = mockProductionApi(permissions, {
    get: {
      [URL]: () => order,
      "/delay-alerts": () => bePage(alerts),
      "/workshops": () => [workshopDto()],
      [`/orders/${order.salesOrderId}/delivery-batches`]: () => ({
        orderId: order.salesOrderId,
        orderNumber: "SO-2026-0042",
        batches: [
          {
            batchId: order.deliveryBatchId,
            seq: 2,
            windowStart: "2026-12-10",
            windowEnd: "2026-12-15",
          },
        ],
      }),
      [`${URL}/slip`]: () => ({
        fileName: "phieu.pdf",
        url: "https://files.example.com/phieu.pdf",
        expiresAt: "2026-11-20T04:00:00Z",
      }),
      [`${URL}/write-offs`]: () => [],
      "/goods-receipts": () =>
        bePage([
          {
            id: "gr-1",
            number: "GR-20261126-0001",
            warehouseCode: "HNI",
            status: "CLOSED",
            receivedAt: "2026-11-26T01:00:00Z",
            receivedByName: "Lý Văn Tâm",
            cartons: 8,
            handedOverCartons: 10,
          },
        ]),
      [`${URL}/sample-rounds`]: () =>
        sampleRounds({ status: order.status, rounds: [], waitingRoundId: null }),
    },
    post: {
      [`${URL}/sending`]: () => ({ ...order, status: "SENT", sentAt: "2026-11-20T03:00:00Z" }),
      [`${URL}/acceptance`]: () => ({ ...order, status: "ACCEPTED" }),
    },
  });
  renderProductionScreen(<ProductionOrderDetail id={ID} />, userId);
  return apiSpies;
}

const actionsCard = () => screen.getByRole("region", { name: A.title, hidden: false });

afterEach(() => vi.restoreAllMocks());

describe("ProductionOrderDetail — action-gating (docs 17 §5.3, BR-23 chốt lại 2026-11-20)", () => {
  it("Draft + Điều phối sản xuất (chính người lập) → Gửi xưởng, Sửa nháp, Huỷ đơn", async () => {
    setup(productionOrder(), PRODUCTION_ACTORS.coordinator, COORDINATOR_ID);
    // Header đối tượng (backoffice-erp-ui B10): gửi là nút chính; sửa / huỷ trong menu "⋯", huỷ chữ đỏ ở cuối
    expect(await screen.findByRole("button", { name: A.send })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: A.edit })).toBeNull();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: PRODUCTION_LABELS.detail.moreActions }));
    expect(await screen.findByRole("button", { name: A.edit })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: A.cancel })).toHaveClass("text-danger");
    expect(await screen.findByText("SO-2026-0042")).toBeInTheDocument();
  });

  it("Gửi → POST /sending đúng version, không qua bước duyệt", async () => {
    const user = userEvent.setup();
    const { post } = setup(productionOrder(), PRODUCTION_ACTORS.coordinator, COORDINATOR_ID);
    await user.click(await screen.findByRole("button", { name: A.send }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: A.send }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${URL}/sending`, { version: 3 }));
  });

  it("Sent → Ghi nhận xưởng nhận gửi ngày dự kiến + ghi chú đã cắt khoảng trắng", async () => {
    const user = userEvent.setup();
    const { post } = setup(
      productionOrder({ status: "SENT", sentAt: "2026-11-20T03:00:00Z", sentBy: COORDINATOR_ID }),
      PRODUCTION_ACTORS.coordinator,
      COORDINATOR_ID,
    );
    await user.click(await screen.findByRole("button", { name: A.accept }));
    const dialog = await screen.findByRole("dialog");
    await pickDate(user, within(dialog).getByLabelText(new RegExp(`^${D.expectedDate}`)), EXPECTED);
    await user.type(
      within(dialog).getByLabelText(new RegExp(D.acceptNote)),
      "  anh Hùng xác nhận qua Zalo  ",
    );
    await user.click(within(dialog).getByRole("button", { name: D.confirm }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${URL}/acceptance`, {
        version: 3,
        expectedCompletionDate: EXPECTED,
        note: "anh Hùng xác nhận qua Zalo",
      }),
    );
  });

  it("Draft + Sales Manager → chỉ xem, không có nút thao tác nào", async () => {
    setup(productionOrder(), PRODUCTION_ACTORS.salesManager, MANAGER_ID);
    await screen.findByText(productionOrder().code);
    expect(within(actionsCard()).queryAllByRole("button")).toHaveLength(0);
  });

  it("Sent + Sale (chỉ đọc) → không nút thao tác nào", async () => {
    setup(productionOrder({ status: "SENT" }), PRODUCTION_ACTORS.sales, "sale");
    await screen.findByText(productionOrder().code);
    expect(within(actionsCard()).queryAllByRole("button")).toHaveLength(0);
  });

  it("Accepted + cần duyệt mẫu → Tải mẫu vòng 1 là nút chính đầu trang, mở đúng hộp thoại", async () => {
    const user = userEvent.setup();
    setup(
      productionOrder({ status: "ACCEPTED", expectedCompletionDate: "2026-12-05" }),
      PRODUCTION_ACTORS.coordinator,
      COORDINATOR_ID,
    );
    const upload = await screen.findByRole("button", {
      name: PRODUCTION_LABELS.sample.openRound(1),
    });
    expect(actionsCard()).toContainElement(upload);
    await user.click(upload);
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("button", { name: PRODUCTION_LABELS.sample.submitOpen }),
    ).toBeInTheDocument();
  });

  it("Accepted + cần duyệt mẫu + Sale (chỉ đọc) → không có nút tải mẫu", async () => {
    setup(productionOrder({ status: "ACCEPTED" }), PRODUCTION_ACTORS.sales, "sale");
    await screen.findByText(productionOrder().code);
    expect(within(actionsCard()).queryAllByRole("button")).toHaveLength(0);
  });

  it("Đơn đã nhận hiện người gửi và ghi chú khi nhận đơn", async () => {
    setup(
      productionOrder({
        status: "ACCEPTED",
        sentAt: "2026-11-20T03:00:00Z",
        sentBy: COORDINATOR_ID,
        expectedCompletionDate: "2026-12-05",
        acceptanceNote: "Chị Lan xác nhận qua email",
      }),
      PRODUCTION_ACTORS.salesManager,
      MANAGER_ID,
    );
    expect(await screen.findByText("Chị Lan xác nhận qua email")).toBeInTheDocument();
    expect(screen.getByText(PRODUCTION_LABELS.detail.sentBy)).toBeInTheDocument();
  });

  it("Điều phối sản xuất thấy cảnh báo trễ của Đơn sản xuất (BE V20261209000400)", async () => {
    const order = productionOrder({ status: "ACCEPTED", expectedCompletionDate: "2026-12-20" });
    const alert = {
      id: "alert-1",
      type: "AT_RISK",
      open: true,
      salesOrderId: order.salesOrderId,
      productionOrderId: order.id,
      productionOrderCode: order.code,
      openedAt: "2026-11-20T03:00:00Z",
    };
    setup(order, PRODUCTION_ACTORS.coordinator, COORDINATOR_ID, [alert]);
    const panel = await screen.findByRole("region", { name: PRODUCTION_LABELS.alerts.orderTitle });
    expect(within(panel).getByText(DELAY_ALERT_LABELS.AT_RISK)).toBeInTheDocument();
  });

  it("Closed → không render nút mutating nào", async () => {
    setup(
      productionOrder({
        status: "CLOSED",
        closingReason: "Xưởng dừng",
        sentAt: "2026-11-20T03:00:00Z",
      }),
      PRODUCTION_ACTORS.coordinator,
      COORDINATOR_ID,
    );
    expect(await screen.findByText("Xưởng dừng")).toBeInTheDocument();
    expect(within(actionsCard()).queryAllByRole("button")).toHaveLength(0);
  });

  it("BR-25: vượt sức chứa → banner cảnh báo nhưng vẫn gửi được", async () => {
    const base = productionOrder();
    const capacity = base.capacity
      ? { ...base.capacity, exceedsProjected: true, shortfallM3: 1.5 }
      : null;
    setup(productionOrder({ capacity }), PRODUCTION_ACTORS.coordinator, COORDINATOR_ID);
    expect(await screen.findByText(PRODUCTION_LABELS.detail.capacityTitle)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: A.send })).toBeEnabled();
  });

  it("tab Phiếu nhập: có quyền đọc phiếu → bảng phiếu của đơn; thiếu quyền → không tab, không gọi API", async () => {
    const user = userEvent.setup();
    const order = productionOrder({ status: "PARTIALLY_RECEIVED", sentAt: "2026-11-20T03:00:00Z" });
    const { get } = setup(
      order,
      [...PRODUCTION_ACTORS.coordinator, GOODS_RECEIPT_PERMISSIONS.read],
      COORDINATOR_ID,
    );
    await user.click(
      await screen.findByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.receipts }),
    );
    expect(await screen.findByRole("link", { name: "GR-20261126-0001" })).toHaveAttribute(
      "href",
      "/admin/receipts/gr-1",
    );
    // Phiếu bàn giao: đã đếm / đã bàn giao
    expect(screen.getByRole("cell", { name: "8/10" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(
      "/goods-receipts",
      expect.objectContaining({ params: expect.objectContaining({ productionOrderId: ID }) }),
    );
  });

  it("thiếu quyền đọc phiếu nhập → không có tab Phiếu nhập", async () => {
    const { get } = setup(productionOrder(), PRODUCTION_ACTORS.salesManager, MANAGER_ID);
    await screen.findByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.history });
    expect(screen.queryByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.receipts })).toBeNull();
    expect(get.mock.calls.some(([url]) => url === "/goods-receipts")).toBe(false);
  });
});

describe("ProductionOrderDetail — xưởng, phiếu sản xuất, đơn bù (ADR-0023)", () => {
  const T = PRODUCTION_LABELS.detail.tabs;
  const sentOrder = (overrides: Partial<ProductionOrder> = {}) =>
    productionOrder({
      status: "ACCEPTED",
      sentAt: "2026-11-20T03:00:00Z",
      sentBy: COORDINATOR_ID,
      expectedCompletionDate: "2026-12-05",
      ...overrides,
    });

  it("Sale: thấy tên xưởng; không có production-dispatch:READ → không có tab phiếu, không sức chứa", async () => {
    // BE bỏ ghi chú nhận đơn và sức chứa khỏi JSON với người gọi này; tên xưởng ai đọc được đơn cũng thấy
    const order = sentOrder({ acceptanceNote: null, capacity: null });
    setup(order, PRODUCTION_ACTORS.sales, "sale");
    expect(await screen.findByText("Xưởng In Minh Phát")).toBeInTheDocument();
    expect(screen.getByText(PRODUCTION_LABELS.detail.workshop)).toBeInTheDocument();
    expect(screen.queryByText(PRODUCTION_LABELS.detail.acceptanceNote)).not.toBeInTheDocument();
    expect(screen.queryByText(PRODUCTION_LABELS.detail.capacityTitle)).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: T.slip })).not.toBeInTheDocument();
  });

  it("Quản lý kho: tab phiếu → tải phiếu bằng link BE ký", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { get } = setup(sentOrder(), PRODUCTION_ACTORS.warehouseManager, "wm");
    await user.click(await screen.findByRole("tab", { name: T.slip }));
    await user.click(screen.getByRole("button", { name: PRODUCTION_LABELS.slip.download }));
    await waitFor(() => expect(get.mock.calls.some(([url]) => url === `${URL}/slip`)).toBe(true));
    await waitFor(() => expect(open).toHaveBeenCalled());
  });

  it("đơn nháp chưa có phiếu → không có tab phiếu", async () => {
    setup(productionOrder(), PRODUCTION_ACTORS.coordinator, COORDINATOR_ID);
    await screen.findByRole("tab", { name: T.history });
    expect(screen.queryByRole("tab", { name: T.slip })).not.toBeInTheDocument();
  });

  it("không gọi /dispatch, không có nút gửi lại mail", async () => {
    const { get } = setup(sentOrder(), PRODUCTION_ACTORS.coordinator, COORDINATOR_ID);
    await screen.findByRole("tab", { name: T.slip });
    expect(get.mock.calls.some(([url]) => url.endsWith("/dispatch"))).toBe(false);
    expect(screen.queryByRole("button", { name: /gửi lại/i })).not.toBeInTheDocument();
  });

  it("đơn bù: nhãn 'bù', link về đơn gốc; đơn gốc: link các đơn bù", async () => {
    setup(
      sentOrder({
        kind: "REPLACEMENT",
        replacesProductionOrderId: "po-origin",
        replacesProductionOrderCode: "PRD-GOC-01",
        replacements: [{ id: "po-bu-2", code: "PRD-BU-02", status: "DRAFT" }],
      }),
      PRODUCTION_ACTORS.coordinator,
      COORDINATOR_ID,
    );
    expect(await screen.findByText(PRODUCTION_LABELS.kind.REPLACEMENT)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "PRD-GOC-01" })).toHaveAttribute(
      "href",
      "/admin/production-orders/po-origin",
    );
    expect(screen.getByRole("link", { name: "PRD-BU-02" })).toHaveAttribute(
      "href",
      "/admin/production-orders/po-bu-2",
    );
  });
});
