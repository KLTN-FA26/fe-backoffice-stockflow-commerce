/**
 * Bàn giao thùng đã in cho kho đếm (docs 17 §4.3 bước 11; BE `/goods-receipts/production/handovers`): bốn số thùng của
 * dòng, bàn giao trong phần còn phải làm, vượt thì chặn, rút trước / sau khi kho đếm, vai trò không có quyền.
 */
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GOODS_RECEIPT_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import {
  COORDINATOR_ID,
  MANAGER_ID,
  PRODUCTION_ACTORS,
  productionOrder,
  workshopDto,
} from "../__fixtures__/production-order";
import { sampleRounds } from "../__fixtures__/sample-rounds";
import { ProductionOrderDetail } from "../components/ProductionOrderDetail";
import { productionOrderErrorMessage } from "../errors";

import type { PermissionCode } from "@/lib/auth";
import type { RouteHandler } from "@/test/production-screen";
import type { ProductionOrder } from "../types";

const L = PRODUCTION_LABELS.handover;
const C = PRODUCTION_LABELS.detail.lineColumns;
const HANDOVERS = "/goods-receipts/production/handovers";
const RECEIPT = { id: "gr-9", number: "GR-20261222-0009" };
const WITHDRAWAL = `/goods-receipts/${RECEIPT.id}/handover-withdrawal`;

/** Đơn đang in: áo 10 thùng (nhập 3, chờ đếm 5, còn 2), mũ 4 thùng chưa bàn giao; một lần bàn giao kho chưa đếm. */
function printing(overrides: Partial<ProductionOrder> = {}): ProductionOrder {
  const base = productionOrder({ status: "PARTIALLY_RECEIVED" });
  const [shirt, cap] = base.lines;
  if (!shirt || !cap) throw new Error("fixture cần hai dòng");
  return {
    ...base,
    lines: [
      { ...shirt, receivedCartons: 3, awaitingReceiptCartons: 5, remainingCartons: 2 },
      { ...cap, receivedCartons: 0, awaitingReceiptCartons: 0, remainingCartons: 4 },
    ],
    openHandovers: [
      {
        receiptId: RECEIPT.id,
        receiptNumber: RECEIPT.number,
        openedAt: "2026-12-22T03:00:00Z",
        lines: [{ productionOrderLineId: shirt.id, cartons: 5 }],
      },
    ],
    ...overrides,
  };
}

function setup(
  order: ProductionOrder,
  permissions: readonly PermissionCode[] = PRODUCTION_ACTORS.coordinator,
  post: Record<string, RouteHandler> = {},
  userId = COORDINATOR_ID,
) {
  const url = `/production-orders/${order.id}`;
  const spies = mockProductionApi(permissions, {
    get: {
      [url]: () => order,
      "/delay-alerts": () => ({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }),
      "/workshops": () => [workshopDto()],
      "/goods-receipts": () => ({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }),
      [`/orders/${order.salesOrderId}/delivery-batches`]: () => ({
        orderId: order.salesOrderId,
        orderNumber: "SO-2026-0042",
        batches: [],
      }),
      [`${url}/write-offs`]: () => [],
      [`${url}/sample-rounds`]: () =>
        sampleRounds({ status: order.status, rounds: [], waitingRoundId: null }),
    },
    post: { [HANDOVERS]: () => RECEIPT, [WITHDRAWAL]: () => RECEIPT, ...post },
  });
  renderProductionScreen(<ProductionOrderDetail id={order.id} />, userId);
  return spies;
}

/** Như BE: câu chung (tiếng Anh) nêu dòng sai đầu tiên và số còn lại; câu ở từng dòng đã dịch, không có số. */
const exceeds = (left: number, refusedLines: number) =>
  new ApiError(
    409,
    "HANDOVER_EXCEEDS_PRODUCTION_ORDER",
    `Receipt line 1: SKU of PRD-1 orders 4 carton(s) and ${left} are left to hand over, not 4`,
    Object.fromEntries(
      Array.from({ length: refusedLines }, (_, i) => [
        `lines[${i}].cartons`,
        "Số thùng bàn giao vượt phần còn phải làm của Đơn sản xuất",
      ]),
    ),
  );

const skuOf = (order: ProductionOrder, index: number) => order.lines[index]?.sku ?? "";
const cartonsField = (dialog: HTMLElement, sku: string) =>
  within(dialog).getByRole("textbox", { name: L.cartonsOf(sku) });

async function openHandover(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: PRODUCTION_LABELS.actions.handOver }));
  return screen.findByRole("dialog");
}

async function openWithdrawal(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: new RegExp(RECEIPT.number) }));
  await user.click(await screen.findByRole("button", { name: L.withdraw }));
  return screen.findByRole("dialog");
}

afterEach(() => vi.restoreAllMocks());

describe("Bốn số thùng của dòng và các lần bàn giao còn mở", () => {
  it("mỗi dòng: đặt, chờ kho đếm, đã nhập, còn phải làm — đúng số BE trả", async () => {
    const order = printing();
    setup(order);
    const row = (await screen.findByText(skuOf(order, 0))).closest("tr");
    if (!row) throw new Error("không thấy dòng");
    const table = within(row.closest("table") ?? row);
    const headers = table.getAllByRole("columnheader").map((h) => h.textContent);
    const cells = within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
    const figure = (header: string) => cells[headers.indexOf(header)];
    expect([C.cartons, C.awaiting, C.received, C.remaining].map(figure)).toEqual([
      "10",
      "5",
      "3",
      "2",
    ]);
  });

  it("lần bàn giao còn mở: số phiếu là link khi đọc được phiếu nhập, chỉ là chữ khi không", async () => {
    const order = printing();
    setup(order, [...PRODUCTION_ACTORS.coordinator, GOODS_RECEIPT_PERMISSIONS.read]);
    expect(await screen.findByRole("link", { name: RECEIPT.number })).toHaveAttribute(
      "href",
      `/admin/receipts/${RECEIPT.id}`,
    );
    expect(screen.getByText(L.line(skuOf(order, 0), "5"))).toBeInTheDocument();
  });

  it("Điều phối không đọc được phiếu nhập → vẫn thấy số phiếu, không có link", async () => {
    setup(printing());
    expect(await screen.findByText(RECEIPT.number)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: RECEIPT.number })).toBeNull();
  });
});

describe("Bàn giao", () => {
  it("trong phần còn phải làm → gửi đúng dòng có số thùng và ghi chú", async () => {
    const user = userEvent.setup();
    const order = printing();
    const { post } = setup(order);
    const dialog = await openHandover(user);
    expect(within(dialog).getByRole("button", { name: L.submit })).toBeDisabled();
    await user.type(cartonsField(dialog, skuOf(order, 1)), "3");
    await user.type(within(dialog).getByLabelText(L.note), "Pallet 2");
    expect(within(dialog).getByText(L.total("3"))).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(HANDOVERS, {
        productionOrderId: order.id,
        lines: [{ productionOrderLineId: order.lines[1]?.id, cartons: 3 }],
        note: "Pallet 2",
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("'Điền hết' → mọi dòng bằng đúng phần còn phải làm, không phải số đặt", async () => {
    const user = userEvent.setup();
    const order = printing();
    setup(order);
    const dialog = await openHandover(user);
    await user.click(within(dialog).getByRole("button", { name: L.fillAll }));
    expect(cartonsField(dialog, skuOf(order, 0))).toHaveValue("2");
    expect(cartonsField(dialog, skuOf(order, 1))).toHaveValue("4");
  });

  it("nhiều hơn phần còn phải làm → báo tại dòng, không gửi được", async () => {
    const user = userEvent.setup();
    const order = printing();
    const { post } = setup(order);
    const dialog = await openHandover(user);
    await user.type(cartonsField(dialog, skuOf(order, 0)), "3");
    expect(await within(dialog).findByText(L.validation.exceeds("2"))).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: L.submit })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("BE từ chối vì người khác vừa bàn giao → số còn lại mới hiện đúng dòng, hộp thoại vẫn mở", async () => {
    const user = userEvent.setup();
    const order = printing();
    const refused = exceeds(1, 1);
    setup(order, undefined, {
      [HANDOVERS]: () => {
        throw refused;
      },
    });
    const dialog = await openHandover(user);
    await user.type(cartonsField(dialog, skuOf(order, 1)), "4");
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    expect(await within(dialog).findByText(L.validation.exceeds("1"))).toBeInTheDocument();
    expect(within(dialog).getByText(productionOrderErrorMessage(refused))).toBeInTheDocument();
    expect(within(dialog).queryByText(/left to hand over/)).toBeNull();
  });

  it("BE từ chối hai dòng → dòng đầu có số còn lại, dòng sau báo vượt", async () => {
    const user = userEvent.setup();
    const order = printing();
    setup(order, undefined, {
      [HANDOVERS]: () => {
        throw exceeds(1, 2);
      },
    });
    const dialog = await openHandover(user);
    await user.click(within(dialog).getByRole("button", { name: L.fillAll }));
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    const errorAt = (index: number) =>
      within(cartonsField(dialog, skuOf(order, index)).closest("tr") as HTMLElement).findByRole(
        "alert",
      );
    expect(await errorAt(0)).toHaveTextContent(L.validation.exceeds("1"));
    expect(await errorAt(1)).toHaveTextContent(L.validation.exceedsRemaining);
  });

  it("đơn tải lại sau khi bị từ chối → còn phải làm theo số mới, 'Điền hết' điền số mới, gửi lại được", async () => {
    const user = userEvent.setup();
    const order = printing();
    const [shirt, cap] = order.lines;
    if (!shirt || !cap) throw new Error("fixture cần hai dòng");
    let taken = false;
    const { post } = setup(order, undefined, {
      [HANDOVERS]: () => {
        if (taken) return RECEIPT;
        taken = true;
        // Người khác vừa bàn giao: áo hết, mũ còn 1 — bản đơn đọc lần sau đã khác
        Object.assign(shirt, { awaitingReceiptCartons: 7, remainingCartons: 0 });
        Object.assign(cap, { awaitingReceiptCartons: 3, remainingCartons: 1 });
        throw exceeds(1, 1);
      },
    });
    const dialog = await openHandover(user);
    await user.type(cartonsField(dialog, cap.sku), "4");
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    const row = cartonsField(dialog, cap.sku).closest("tr") as HTMLElement;
    expect(await within(row).findByText("1")).toBeInTheDocument();
    expect(cartonsField(dialog, cap.sku)).toHaveValue("4");
    await user.click(within(dialog).getByRole("button", { name: L.fillAll }));
    expect(cartonsField(dialog, shirt.sku)).toHaveValue("");
    expect(cartonsField(dialog, cap.sku)).toHaveValue("1");
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(
        HANDOVERS,
        expect.objectContaining({ lines: [{ productionOrderLineId: cap.id, cartons: 1 }] }),
      ),
    );
  });

  it("không còn thùng phải làm → không có nút Bàn giao", async () => {
    const order = printing();
    const lines = order.lines.map((line) => ({ ...line, remainingCartons: 0 }));
    setup({ ...order, lines });
    expect(await screen.findByText(RECEIPT.number)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: PRODUCTION_LABELS.actions.handOver })).toBeNull();
  });
});

describe("Rút bàn giao", () => {
  it("kho chưa đếm → rút được, đúng phiếu, không gửi gì thêm", async () => {
    const user = userEvent.setup();
    const { post } = setup(printing());
    const dialog = await openWithdrawal(user);
    expect(within(dialog).getByText(L.withdrawDescription("5"))).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.withdraw }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(WITHDRAWAL));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("kho đã đếm → nói lý do bằng tiếng Việt và khoá nút", async () => {
    const user = userEvent.setup();
    setup(printing(), undefined, {
      [WITHDRAWAL]: () => {
        throw new ApiError(409, "HANDOVER_COUNTING_STARTED", "The warehouse has counted");
      },
    });
    const dialog = await openWithdrawal(user);
    await user.click(within(dialog).getByRole("button", { name: L.withdraw }));
    expect(await within(dialog).findByText(/Kho đã bắt đầu đếm/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: L.withdraw })).toBeDisabled();
  });
});

describe("Vai trò không có production-handovers:CREATE", () => {
  it.each(["salesManager", "sales", "warehouseManager"] as const)(
    "%s → xem được số và lần bàn giao, không bàn giao, không rút",
    async (role) => {
      setup(printing(), PRODUCTION_ACTORS[role], {}, MANAGER_ID);
      expect(await screen.findByText(RECEIPT.number)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: PRODUCTION_LABELS.actions.handOver })).toBeNull();
      expect(screen.queryByRole("button", { name: new RegExp(RECEIPT.number) })).toBeNull();
    },
  );
});
