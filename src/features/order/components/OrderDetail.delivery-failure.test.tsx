/**
 * Chi tiết đơn — khối "Lô hàng hoàn về" (WF-05, D58; FE-VIEC-CAN-LAM §2.B–§2.E): nút theo `decisionOptions` + quyền, hộp
 * thoại giao lại (phí bắt buộc, khoá ở 0, gợi ý phí không tự điền), rút quyết định, chấm dứt (nguyên nhân, căn cứ,
 * nguyên nhân các ca khác), nhãn giữ đơn mới; "Đóng phần thất lạc" trên lô hãng báo mất (Q-12, F-5).
 */
import { act, screen, waitFor, within } from "@testing-library/react";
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
const SHIPMENT_ID = apiPartialOrder.shipments?.[0]?.shipmentId ?? "";
const baseShipment = apiPartialOrder.shipments?.[0] ?? {
  shipmentId: SHIPMENT_ID,
  status: "RETURNED",
};
/** D58: hãng báo hoàn → đơn giữ DELIVERY_FAILED tới khi Sale quyết. */
const heldOrder = apiOrderWith({
  ...apiPartialOrder,
  status: "ON_HOLD",
  holdReason: "DELIVERY_FAILED",
  shipments: [{ ...baseShipment, status: "RETURNED" }],
});
const CASE_ID = "c0000000-0000-4000-8000-000000000001";
const CASE_PATH = `${FAILURES_PATH}/${CASE_ID}`;
/** Hàng đã về, chờ quyết, có đợt 3 đi kèm được. */
const awaitingCase = {
  caseId: CASE_ID,
  orderId: apiOrder.orderId,
  orderNumber: apiOrder.orderNumber,
  shipmentId: SHIPMENT_ID,
  receiptNumber: "RR-20261110-0001",
  failureReason: "CUSTOMER_ABSENT",
  status: "OPEN",
  openedAt: "2026-11-10T03:00:00Z",
  awaitingDecision: true,
  goodsBackAt: "2026-11-11T03:00:00Z",
  replyDays: 7,
  decisionDueAt: "2026-11-18T17:00:00Z",
  contractHasFailedDeliveryClause: true,
  decisionOptions: ["OWN_TRIP", "WITH_NEXT_BATCH", "TERMINATE"],
  nextBatch: { id: "b-3", seq: 3, windowStart: "2026-12-10", windowEnd: "2026-12-12" },
  lines: [{ orderLineId: "l1", units: 3000, heldUnits: 3000 }],
  cartons: [],
};
const inTransitCase = {
  ...awaitingCase,
  receiptNumber: undefined,
  awaitingReceipt: true,
  goodsBackAt: undefined,
  decisionDueAt: undefined,
  decisionOptions: ["TERMINATE"],
  nextBatch: undefined,
};

async function renderWith(
  permissions: readonly PermissionCode[],
  cases: unknown[],
  order: unknown = heldOrder,
) {
  mockOrderApiGet(permissions, {
    [DETAIL_PATH]: () => order,
    [FAILURES_PATH]: () => cases,
  });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
  return screen.findByRole("region", { name: "Lô hàng hoàn về" });
}

async function openDialog(section: HTMLElement, button: string | RegExp) {
  await userEvent.click(await within(section).findByRole("button", { name: button }));
  return screen.findByRole("dialog");
}

// Các khối được kiểm nằm ở tab "delivery" của trang chi tiết đơn (`OrderDetailTabs`)
openOrderDetailTabInFile("delivery");

describe("OrderDetail — Lô hàng hoàn về: hiển thị + nút theo decisionOptions (§2.B)", () => {
  it("đơn giữ DELIVERY_FAILED → nhãn giữ mới, không Gỡ giữ, không còn câu 'tạo đơn mới'", async () => {
    await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase]);
    expect(screen.getByText("Hàng giao không thành công chờ Sale quyết định")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gỡ giữ" })).not.toBeInTheDocument();
    expect(screen.queryByText(/tạo đơn mới/)).not.toBeInTheDocument();
  });

  it("Sale + ca chờ quyết có đợt sau → ba nút; hạn hiện NGÀY CUỐI (decisionDueAt − 1 ngày)", async () => {
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase]);
    expect(await within(section).findByText("Chờ Sale quyết định")).toBeInTheDocument();
    expect(within(section).getByText(/hết ngày 18\/11\/2026 \(7 ngày\)/)).toBeInTheDocument();
    for (const name of ["Giao lại riêng", "Giao kèm đợt 3", /Chấm dứt phần chưa giao/]) {
      expect(within(section).getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("hàng đang về → 'Hàng đang về kho', chỉ Chấm dứt", async () => {
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [inTransitCase]);
    expect((await within(section).findAllByText("Hàng đang về kho")).length).toBeGreaterThan(0);
    expect(within(section).getAllByRole("button")).toHaveLength(1);
    expect(
      within(section).getByRole("button", { name: /Chấm dứt phần chưa giao/ }),
    ).toBeInTheDocument();
  });

  it("Quản lý kho (chỉ đọc) → thấy ca, không nút nào", async () => {
    const section = await renderWith(ORDER_PERMISSION_SETS.warehouseManager, [awaitingCase]);
    expect(await within(section).findByText("Phiếu RR-20261110-0001")).toBeInTheDocument();
    expect(within(section).queryAllByRole("button")).toHaveLength(0);
  });

  it("quá hạn + hợp đồng chưa có điều khoản → hai huy hiệu", async () => {
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [
      { ...awaitingCase, overdue: true, contractHasFailedDeliveryClause: false },
    ]);
    expect(await within(section).findByText("Quá hạn")).toBeInTheDocument();
    expect(within(section).getByText("HĐ chưa có điều khoản")).toBeInTheDocument();
  });

  it("phí đã thu bị huỷ sau khi khách trả → báo Kế toán hoàn tay", async () => {
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [
      {
        ...awaitingCase,
        status: "REDELIVERED",
        decisionOptions: [],
        redeliveryFeeNet: 500000,
        redeliveryFeeState: "DROPPED",
        redeliveryFeeRefundOwed: 540000,
      },
    ]);
    expect(await within(section).findByText(/Kế toán hoàn tay/)).toBeInTheDocument();
    expect(within(section).getByText("Không thu phí giao lại")).toBeInTheDocument();
  });
});

describe("OrderDetail — Giao lại (§2.C)", () => {
  function mockPost() {
    return vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { ...awaitingCase, status: "REDELIVERY", decisionOptions: [] } });
  }

  it("giao lại riêng: ô phí TRỐNG lúc mở, chưa nhập thì không gửi được; gửi không kèm travelsWithBatchId", async () => {
    const post = mockPost();
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase]);
    const dialog = await openDialog(section, "Giao lại riêng");
    const fee = within(dialog).getByLabelText(/Phí giao lại/);
    expect(fee).toHaveValue("");
    await userEvent.type(within(dialog).getByLabelText("Ghi chú *"), "Khách hẹn tuần sau");
    const submit = within(dialog).getByRole("button", { name: "Lưu quyết định" });
    expect(submit).toBeDisabled();
    await userEvent.type(fee, "0");
    await waitFor(() => expect(submit).toBeEnabled());
    await userEvent.click(submit);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${CASE_PATH}/redelivery`,
        {
          mode: "OWN_TRIP",
          cause: "CUSTOMER_ABSENT",
          redeliveryFee: 0,
          note: "Khách hẹn tuần sau",
        },
        expect.anything(),
      ),
    );
  });

  it("nguyên nhân không của khách → ô phí khoá ở 0 kèm giải thích", async () => {
    mockPost();
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase]);
    const dialog = await openDialog(section, "Giao lại riêng");
    await pickOption(
      userEvent.setup(),
      within(dialog).getByRole("combobox", { name: /Nguyên nhân thực tế/ }),
      "Lý do khác",
    );
    const fee = within(dialog).getByLabelText(/Phí giao lại/);
    expect(fee).toBeDisabled();
    expect(fee).toHaveValue("0");
    expect(within(dialog).getByText(/Lỗi không do khách/)).toBeInTheDocument();
  });

  it("giao kèm đợt 3: gửi travelsWithBatchId = nextBatch.id", async () => {
    const post = mockPost();
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase]);
    const dialog = await openDialog(section, "Giao kèm đợt 3");
    expect(within(dialog).getByText(/Đợt 3, cửa sổ/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Phí giao lại/), "500000");
    await userEvent.type(within(dialog).getByLabelText("Ghi chú *"), "Đi cùng đợt 3");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu quyết định" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${CASE_PATH}/redelivery`,
        expect.objectContaining({
          mode: "WITH_NEXT_BATCH",
          travelsWithBatchId: "b-3",
          redeliveryFee: 500000,
        }),
        expect.anything(),
      ),
    );
  });

  it("không còn gợi ý phí (quyết định 02/12/2026): không nút 'Gợi ý phí', Sale gõ phí và body không có feeSuggestionId", async () => {
    const post = mockPost();
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase]);
    const dialog = await openDialog(section, "Giao lại riêng");
    expect(within(dialog).queryByRole("button", { name: "Gợi ý phí" })).not.toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Phí giao lại/), "1200000");
    await userEvent.type(within(dialog).getByLabelText("Ghi chú *"), "Đặt xe mới ngoài hệ thống");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu quyết định" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${CASE_PATH}/redelivery`,
        {
          mode: "OWN_TRIP",
          cause: "CUSTOMER_ABSENT",
          redeliveryFee: 1200000,
          note: "Đặt xe mới ngoài hệ thống",
        },
        expect.anything(),
      ),
    );
    expect(post.mock.calls.some(([url]) => String(url).includes("fee-suggestions"))).toBe(false);
  });
});

describe("OrderDetail — giao lại đi thẳng kiểm thùng (WF-05, chốt 03/12/2026)", () => {
  const redelivering = apiOrderWith({
    ...apiPartialOrder,
    status: "PARTIALLY_FULFILLED",
    shipments: [{ ...baseShipment, status: "RETURNED" }],
  });

  it("ca giao lại phát hành thẳng sang kiểm thùng → thanh tiến trình đứng ở Kiểm thùng, ghi chú đỏ 'Giao hàng lại'", async () => {
    await renderWith(
      ORDER_PERMISSION_SETS.salesStaff,
      [
        {
          ...awaitingCase,
          status: "REDELIVERY",
          awaitingDecision: false,
          decisionOptions: ["TERMINATE"],
          redeliveryMode: "OWN_TRIP",
          releasedAt: "2026-11-12T03:00:00Z",
          straightToCheck: true,
        },
      ],
      redelivering,
    );
    const lifecycle = screen.getByRole("list", { name: "Vòng đời đơn hàng" });
    const current = await waitFor(() => {
      const step = within(lifecycle)
        .getAllByRole("listitem")
        .find((item) => item.getAttribute("aria-current") === "step");
      expect(step).toBeDefined();
      expect(within(step as HTMLElement).getByText("Giao hàng lại")).toBeInTheDocument();
      return step as HTMLElement;
    });
    expect(within(current).getByText("Kiểm thùng")).toBeInTheDocument();
  });

  it("nút quyết định của Sale nằm trên đầu thẻ, cùng hàng với số phiếu", async () => {
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase]);
    const receipt = await within(section).findByText(/RR-20261110-0001/);
    const header = receipt.parentElement as HTMLElement;
    expect(within(header).getByRole("button", { name: "Giao lại riêng" })).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Giao kèm đợt 3" })).toBeInTheDocument();
  });
});

describe("OrderDetail — Rút quyết định giao lại (§2.C'')", () => {
  it("ca REDELIVERY chưa release có WITHDRAW → rút với lý do", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: awaitingCase });
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [
      {
        ...awaitingCase,
        status: "REDELIVERY",
        decisionOptions: ["TERMINATE", "WITHDRAW"],
        redeliveryMode: "OWN_TRIP",
      },
    ]);
    expect(
      await within(section).findByText("Đã quyết giao lại, chờ kho release"),
    ).toBeInTheDocument();
    const dialog = await openDialog(section, "Rút quyết định giao lại");
    await userEvent.type(within(dialog).getByLabelText(/Lý do rút/), "Khách đổi ý");
    await userEvent.click(within(dialog).getByRole("button", { name: "Rút quyết định" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${CASE_PATH}/redelivery-withdrawal`,
        { note: "Khách đổi ý" },
        expect.anything(),
      ),
    );
  });
});

describe("OrderDetail — Chấm dứt phần chưa giao (§2.C')", () => {
  const otherCase = {
    ...inTransitCase,
    caseId: "c0000000-0000-4000-8000-000000000002",
    shipmentId: "s-other",
  };

  it("NOTICE khoá khi noticeAllowed=false; nguyên nhân cho ca khác còn mở; body đủ cause / basis / otherCauses", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: awaitingCase });
    const user = userEvent.setup();
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase, otherCase]);
    const items = await within(section).findAllByRole("listitem");
    const first = items[0] as HTMLElement;
    const dialog = await openDialog(first, /Chấm dứt phần chưa giao/);
    expect(within(dialog).getByRole("radio", { name: /chấm dứt bằng thông báo/i })).toBeDisabled();
    await pickOption(
      user,
      within(dialog).getByRole("combobox", { name: /Nguyên nhân thực tế của ca này/ }),
      "Khách từ chối nhận",
    );
    await user.click(within(dialog).getByRole("radio", { name: "Khách đồng ý huỷ" }));
    await pickOption(
      user,
      within(dialog).getByRole("combobox", { name: /Ca hàng đang về/ }),
      "Khách vắng mặt",
    );
    await user.type(within(dialog).getByLabelText("Ghi chú *"), "Khách đồng ý huỷ qua email");
    await user.click(within(dialog).getByRole("button", { name: "Chấm dứt" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${CASE_PATH}/cancellation`,
        {
          note: "Khách đồng ý huỷ qua email",
          cause: "REFUSED",
          basis: "AGREED",
          otherCauses: { [otherCase.caseId]: "CUSTOMER_ABSENT" },
        },
        expect.anything(),
      ),
    );
  });

  it("bản ghi lạc → nút 'Đóng bản ghi', không căn cứ, không ô phí", async () => {
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [
      { ...awaitingCase, awaitingDecision: false, decisionOptions: ["TERMINATE"] },
    ]);
    const dialog = await openDialog(section, /Đóng bản ghi/);
    expect(within(dialog).queryByText("Căn cứ chấm dứt")).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument();
  });
});

describe("OrderDetail — Chấm dứt kèm phí: bên chịu phí (D50)", () => {
  it("giữ phí → phải chọn bên chịu phí (không chọn sẵn, nút khoá); body mang feeBearer", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: awaitingCase });
    const user = userEvent.setup();
    const section = await renderWith(ORDER_PERMISSION_SETS.salesStaff, [awaitingCase]);
    const dialog = await openDialog(section, /Chấm dứt phần chưa giao/);
    await pickOption(
      user,
      within(dialog).getByRole("combobox", { name: /Nguyên nhân thực tế/ }),
      "Khách từ chối nhận",
    );
    await user.click(within(dialog).getByRole("radio", { name: "Khách đồng ý huỷ" }));
    await user.type(within(dialog).getByLabelText("Ghi chú *"), "Khách không nhận lại hàng");
    await user.click(within(dialog).getByRole("checkbox"));
    await user.type(within(dialog).getByLabelText(/Số tiền/), "300000");
    await user.type(within(dialog).getByLabelText(/Lý do giữ/), "Hàng in theo thiết kế");
    await user.type(within(dialog).getByLabelText(/Nội dung/), "Hai bên thống nhất");
    expect(within(dialog).getByRole("radio", { name: "Công ty" })).not.toBeChecked();
    const submit = within(dialog).getByRole("button", { name: "Chấm dứt" });
    expect(submit).toBeDisabled();
    await user.click(within(dialog).getByRole("radio", { name: "Công ty" }));
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `${CASE_PATH}/cancellation`,
        expect.objectContaining({
          feeBearer: "COMPANY",
          agreedFee: expect.objectContaining({ amount: 300000 }),
        }),
        expect.anything(),
      ),
    );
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
    expect(within(dialog).getByText(/tiền được tính ngay/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Ghi chú/), "GHN xác nhận mất kiện");
    expect(within(dialog).getByRole("button", { name: "Đóng phần thất lạc" })).toBeDisabled();
  });

  it("vai không có sales-lost-shipment-closures:APPROVE → không có nút", async () => {
    const card = await renderLost(ORDER_PERMISSION_SETS.coordinator);
    expect(
      within(card).queryByRole("button", { name: /Đóng phần thất lạc/ }),
    ).not.toBeInTheDocument();
  });
});
