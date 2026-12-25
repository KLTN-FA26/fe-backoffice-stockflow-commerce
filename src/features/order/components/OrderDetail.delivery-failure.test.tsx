/**
 * Chi tiết đơn — khối "Ca giao thất bại" (P7, docs 17 §4.15, §5.7) và "Thẻ giao thiếu" (§4.16, §5.8): ca P7 với nút "Ghi
 * quyết định" theo `allowedDecisions` + quyền, hộp thoại quyết định (lọc theo nhóm lỗi, phí khoá khi do bên bán), lịch sử
 * quyết định + rút (GT-44: báo huỷ phí giao lại); ca cũ D58 chỉ đọc; thẻ giao thiếu (GT-43: Sale chọn hướng + thực hiện một
 * lần, không đổi / huỷ được); "Đóng phần thất lạc" (Q-12, F-5).
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import { pickOption } from "@/test/ui-actions";

import { apiOrder, apiOrderWith, apiPartialOrder } from "../__fixtures__/order";
import { DETAIL_PATH } from "../__fixtures__/detail";
import {
  ORDER_PERMISSION_SETS,
  mockOrderApiGet,
  openOrderDetailTabInFile,
  renderOrderScreen,
} from "../__fixtures__/render";
import { OrderDetail } from "./OrderDetail";

import type { PermissionCode } from "@/lib/auth";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => vi.restoreAllMocks());

const FAILURES_PATH = `${DETAIL_PATH}/delivery-failures`;
const SHORTFALL_PATH = `${DETAIL_PATH}/shortfall-cards`;
const SHIPMENT_ID = apiPartialOrder.shipments?.[0]?.shipmentId ?? "";
const baseShipment = apiPartialOrder.shipments?.[0] ?? {
  shipmentId: SHIPMENT_ID,
  status: "DELIVERY_FAILED",
};
/** P7: shipment giao thất bại — đơn KHÔNG đổi trạng thái (GT-9). */
const failedOrder = apiOrderWith({
  ...apiPartialOrder,
  status: "PARTIALLY_FULFILLED",
  shipments: [{ ...baseShipment, status: "DELIVERY_FAILED" }],
});
const CASE_ID = "c0000000-0000-4000-8000-000000000001";
const openCase = {
  caseId: CASE_ID,
  orderId: apiOrder.orderId,
  orderNumber: apiOrder.orderNumber,
  shipmentId: SHIPMENT_ID,
  shipmentCode: "SH-20261210-0007",
  deliveryBatchId: "b-1",
  deliveryBatchSeq: 1,
  failureReason: "CUSTOMER_ABSENT",
  status: "OPEN",
  legacy: false,
  firstFailedOn: "2026-12-10",
  replyDueOn: "2026-12-17",
  overdue: false,
  goodsBack: true,
  allowedDecisions: [
    "REDELIVER_SEPARATE",
    "REDELIVER_WITH_NEXT_BATCH",
    "HOLD_FOR_CUSTOMER",
    "TERMINATE",
  ],
  nextBatches: [{ deliveryBatchId: "b-3", seq: 3, warehouseId: "w-1" }],
  decisions: [],
  version: 5,
};

async function renderWith(
  permissions: readonly PermissionCode[],
  cases: unknown[],
  order: unknown = failedOrder,
  cards: unknown[] = [],
) {
  mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => order,
    [FAILURES_PATH]: () => cases,
    [SHORTFALL_PATH]: () => cards,
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
}

const failureSection = () => screen.findByRole("region", { name: "Ca giao thất bại" });

// Các khối được kiểm nằm ở tab "delivery" của trang chi tiết đơn (`OrderDetailTabs`)
openOrderDetailTabInFile("delivery");

describe("OrderDetail — Ca giao thất bại P7: hiển thị + gating (§5.7)", () => {
  it("Sale + ca chờ quyết → trạng thái, hạn trả lời, nút Ghi quyết định cùng hàng mã lô giao", async () => {
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [openCase]);
    const section = await failureSection();
    expect(await within(section).findByText("Chờ Sale quyết định")).toBeInTheDocument();
    expect(within(section).getByText("17/12/2026")).toBeInTheDocument();
    const header = within(section).getByText("Lô giao SH-20261210-0007")
      .parentElement as HTMLElement;
    expect(within(header).getByRole("button", { name: "Ghi quyết định" })).toBeInTheDocument();
  });

  it("Quản lý kho (không có quyền quyết) → thấy ca, không nút nào", async () => {
    await renderWith(ORDER_PERMISSION_SETS.warehouseManager, [openCase]);
    const section = await failureSection();
    expect(await within(section).findByText("Lô giao SH-20261210-0007")).toBeInTheDocument();
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
  });

  it("quá hạn trả lời → huy hiệu + câu nhắc không tự chấm dứt", async () => {
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [{ ...openCase, overdue: true }]);
    const section = await failureSection();
    expect(await within(section).findByText("Quá hạn trả lời")).toBeInTheDocument();
    expect(within(section).getByText(/không tự chấm dứt/)).toBeInTheDocument();
  });

  it("ca cũ D58 (legacy) → chỉ đọc, không nút", async () => {
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [
      {
        ...openCase,
        legacy: true,
        receiptNumber: "RR-20261110-0001",
        openedAt: "2026-11-10T03:00:00Z",
        awaitingDecision: true,
      },
    ]);
    const section = await failureSection();
    expect(await within(section).findByText("Ca theo luật cũ — chỉ xem")).toBeInTheDocument();
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
  });

  it("lịch sử quyết định: phí, làm hộ, quyết định đã rút gạch ngang kèm lý do", async () => {
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [
      {
        ...openCase,
        decisions: [
          {
            decisionId: "d-1",
            seq: 1,
            decision: "REDELIVER_SEPARATE",
            faultGroup: "CUSTOMER",
            basisNote: "Khách vắng",
            redeliveryFee: 500000,
            decidedAt: "2026-12-11T03:00:00Z",
            decidedByName: "Lan",
            onBehalf: true,
            withdrawnAt: "2026-12-11T05:00:00Z",
            withdrawnReason: "Khách đổi ý",
          },
        ],
      },
    ]);
    const history = await screen.findByRole("region", { name: "Lịch sử quyết định" });
    expect(within(history).getByText("Giao lại riêng")).toHaveClass("line-through");
    expect(within(history).getByText(/Lan \(làm hộ\)/)).toBeInTheDocument();
    expect(within(history).getByText(/Khách đổi ý/)).toBeInTheDocument();
  });

  it("GT-44: rút quyết định có phí → báo phí giao lại bị huỷ, phần đã trả thành số phải trả khách", async () => {
    const decision = {
      decisionId: "d-2",
      seq: 1,
      decision: "REDELIVER_SEPARATE",
      faultGroup: "CUSTOMER",
      redeliveryFee: 500000,
      redeliveryFeeTax: 40000,
      feeInstallmentId: "fee-1",
      decidedAt: "2026-12-11T03:00:00Z",
    };
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [
      { ...openCase, status: "REDELIVERY", decisions: [decision] },
    ]);
    const section = await failureSection();
    await userEvent.click(await within(section).findByRole("button", { name: "Rút quyết định" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Phí giao lại 500\.000.*bị huỷ/)).toBeInTheDocument();
    expect(within(dialog).getByText(/thành tiền phải trả lại khách/)).toBeInTheDocument();
  });
});

describe("OrderDetail — Ghi quyết định (bước 64–66)", () => {
  async function openDialog() {
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [openCase]);
    const section = await failureSection();
    await userEvent.click(await within(section).findByRole("button", { name: "Ghi quyết định" }));
    return screen.findByRole("dialog");
  }

  it("do bên bán → chỉ giao lại; không có ô phí; body đúng DecisionRequest + version", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { ...openCase, status: "REDELIVERY", allowedDecisions: [] } });
    const dialog = await openDialog();
    await pickOption(
      userEvent.setup(),
      within(dialog).getByRole("combobox", { name: /Nhóm lỗi/ }),
      "Do bên bán",
    );
    await userEvent.click(within(dialog).getByRole("combobox", { name: /Quyết định/ }));
    await screen.findByRole("option", { name: "Giao lại riêng" });
    expect(screen.queryByRole("option", { name: "Chấm dứt" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Giữ hàng chờ khách nhận" }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: "Giao lại riêng" }));
    // HOP-DONG-API-L6 D: Sale không nhập phí; lỗi bên bán thì không có phí nào chờ Kế toán
    expect(within(dialog).queryByLabelText(/Phí giao lại/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText("Phí: Kế toán nhập")).not.toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Ghi chú căn cứ/), "Xe hỏng giữa đường");
    await userEvent.click(within(dialog).getByRole("button", { name: "Ghi quyết định" }));
    expect(post).toHaveBeenCalledWith(
      `${FAILURES_PATH}/${CASE_ID}/decisions`,
      {
        faultGroup: "SELLER",
        basisNote: "Xe hỏng giữa đường",
        decision: "REDELIVER_SEPARATE",
        version: 5,
      },
      expect.anything(),
    );
  });

  it("do khách → giao lại: không có ô phí, báo 'Phí: Kế toán nhập'; body không có redeliveryFee", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { ...openCase, status: "REDELIVERY", allowedDecisions: [] } });
    const dialog = await openDialog();
    await pickOption(
      userEvent.setup(),
      within(dialog).getByRole("combobox", { name: /Nhóm lỗi/ }),
      "Do khách",
    );
    await pickOption(
      userEvent.setup(),
      within(dialog).getByRole("combobox", { name: /Quyết định/ }),
      "Giao lại riêng",
    );
    expect(within(dialog).getByText("Phí: Kế toán nhập")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Phí giao lại/)).not.toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Ghi chú căn cứ/), "Khách vắng");
    await userEvent.click(within(dialog).getByRole("button", { name: "Ghi quyết định" }));
    expect(post).toHaveBeenCalledWith(
      `${FAILURES_PATH}/${CASE_ID}/decisions`,
      {
        faultGroup: "CUSTOMER",
        basisNote: "Khách vắng",
        decision: "REDELIVER_SEPARATE",
        version: 5,
      },
      expect.anything(),
    );
  });

  it("chấm dứt bằng thông báo khoá khi chưa quá hạn", async () => {
    const dialog = await openDialog();
    await pickOption(
      userEvent.setup(),
      within(dialog).getByRole("combobox", { name: /Nhóm lỗi/ }),
      "Do khách",
    );
    await pickOption(
      userEvent.setup(),
      within(dialog).getByRole("combobox", { name: /Quyết định/ }),
      "Chấm dứt",
    );
    expect(
      within(dialog).getByText("Chỉ chấm dứt bằng thông báo khi đã quá hạn khách trả lời."),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("combobox", { name: /Căn cứ chấm dứt/ }));
    const notice = await screen.findByRole("option", { name: /Thông báo chấm dứt/ });
    expect(notice).toHaveAttribute("aria-disabled", "true");
  });
});

describe("OrderDetail — Thẻ giao thiếu (§4.16)", () => {
  const exceptionOrder = apiOrderWith({
    ...apiPartialOrder,
    status: "PARTIALLY_FULFILLED",
    shipments: [{ ...baseShipment, status: "DELIVERED_WITH_EXCEPTIONS" }],
  });
  const card = {
    cardId: "card-1",
    orderId: apiOrder.orderId,
    orderNumber: apiOrder.orderNumber,
    shipmentId: SHIPMENT_ID,
    shipmentCode: "SH-1",
    status: "ANSWERED",
    missingCartons: 3,
    thresholdPercent: 2,
    thresholdCartons: 2,
    aboveThreshold: true,
    lines: [
      {
        orderLineId: "l-1",
        sku: "SKU-1",
        shipmentCartons: 100,
        receivedCartons: 97,
        missingCartons: 3,
        reasons: ["WET"],
      },
    ],
    options: [
      { choice: "MAKE_UP_SEPARATE", available: true },
      { choice: "REDUCE", available: true },
    ],
    choice: "REDUCE",
    choiceSource: "UNDER_THRESHOLD",
    chooseDueOn: "2026-12-19",
    version: 2,
  };

  it("Sale: thẻ bớt chọn sẵn (ANSWERED) → nút Thực hiện gửi {version}, nhắc là cuối cùng", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { ...card, status: "EXECUTED" } });
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [], exceptionOrder, [card]);
    const section = await screen.findByRole("region", { name: "Thẻ giao thiếu" });
    expect(await within(section).findByText("Giao thiếu 3 thùng")).toBeInTheDocument();
    expect(within(section).getByText(/Bị từ chối — ướt/)).toBeInTheDocument();
    await userEvent.click(within(section).getByRole("button", { name: "Thực hiện" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/không đổi hướng và không huỷ được/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Thực hiện" }));
    expect(post).toHaveBeenCalledWith(
      `${DETAIL_PATH}/shortfall-cards/card-1/execution`,
      { version: 2 },
      expect.anything(),
    );
  });

  it("GT-43: thẻ SENT → Sale chọn hướng (kèm đợt sau gửi targetBatchId) và thực hiện một lần", async () => {
    const sent = {
      ...card,
      status: "SENT",
      choice: null,
      choiceSource: null,
      options: [
        {
          choice: "MAKE_UP_WITH_NEXT_BATCH",
          available: true,
          targetBatchSeq: 2,
          targetBatchId: "b-2",
        },
        { choice: "MAKE_UP_SEPARATE", available: true },
        { choice: "REDUCE", available: true },
      ],
    };
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { ...sent, status: "EXECUTED" } });
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [], exceptionOrder, [sent]);
    const section = await screen.findByRole("region", { name: "Thẻ giao thiếu" });
    expect(await within(section).findByText("Chờ Sale chọn hướng")).toBeInTheDocument();
    expect(within(section).queryByRole("button", { name: "Huỷ bớt" })).not.toBeInTheDocument();
    await userEvent.click(within(section).getByRole("button", { name: "Chọn hướng xử lý" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/không đổi hướng và không huỷ được/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Thống nhất với khách trước khi bấm/)).toBeInTheDocument();
    const submit = within(dialog).getByRole("button", { name: "Thực hiện" });
    expect(submit).toBeDisabled();
    await userEvent.click(within(dialog).getByRole("radio", { name: /Giao bù kèm đợt 2/ }));
    await userEvent.click(submit);
    expect(post).toHaveBeenCalledWith(
      `${DETAIL_PATH}/shortfall-cards/card-1/execution`,
      { version: 2, choice: "MAKE_UP_WITH_NEXT_BATCH", targetBatchId: "b-2" },
      expect.anything(),
    );
  });

  it("GT-43: thẻ đã thực hiện bằng bớt → không có nút nào (bớt là cuối cùng)", async () => {
    const executed = { ...card, status: "EXECUTED", reductionId: "r-1" };
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [], exceptionOrder, [executed]);
    const section = await screen.findByRole("region", { name: "Thẻ giao thiếu" });
    expect(await within(section).findByText("Giao thiếu 3 thùng")).toBeInTheDocument();
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
  });

  it("Quản lý kho → thấy thẻ, không nút", async () => {
    await renderWith(ORDER_PERMISSION_SETS.warehouseManager, [], exceptionOrder, [card]);
    const section = await screen.findByRole("region", { name: "Thẻ giao thiếu" });
    expect(await within(section).findByText("Giao thiếu 3 thùng")).toBeInTheDocument();
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
  });
});

describe("OrderDetail — Đóng phần thất lạc (Q-12, F-5)", () => {
  const lostOrder = apiOrderWith({
    ...apiPartialOrder,
    status: "PARTIALLY_FULFILLED",
    shipments: [{ ...baseShipment, status: "DELIVERY_FAILED", failureReason: "LOST" }],
  });

  async function renderLost(permissions: readonly PermissionCode[]) {
    mockOrderApiGet(permissions, { [DETAIL_PATH]: () => lostOrder, [FAILURES_PATH]: () => [] });
    await act(async () => {
      renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
    });
    return screen.findByRole("region", { name: "Lô giao" });
  }

  it("Sale có APPROVE → nút trên lô thất lạc; chưa đính tệp xác nhận thì không gửi được", async () => {
    const card = await renderLost(ORDER_PERMISSION_SETS.salesStaff);
    await userEvent.click(within(card).getByRole("button", { name: /Đóng phần thất lạc/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/tiền được tính lại ngay/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Ghi chú/), "GHN xác nhận mất thùng");
    expect(within(dialog).getByRole("button", { name: "Đóng phần thất lạc" })).toBeDisabled();
  });

  it("vai không có sales-lost-shipment-closures:APPROVE → không có nút", async () => {
    const card = await renderLost(ORDER_PERMISSION_SETS.coordinator);
    expect(
      within(card).queryByRole("button", { name: /Đóng phần thất lạc/ }),
    ).not.toBeInTheDocument();
  });
});
