import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PAYMENT_INSTALLMENT_PERMISSIONS } from "@/constants/payment";

import { apiOrder } from "../__fixtures__/order";
import { ORDER_PERMISSION_SETS, mockOrderApiGet, renderOrderScreen } from "../__fixtures__/render";
import { OrderDetail } from "./OrderDetail";

import type { RouteHandler } from "../__fixtures__/render";
import type { OrderDto } from "../types";
import { clickOrderDetailTab } from "../__fixtures__/render";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const DETAIL_PATH = `/orders/${apiOrder.orderId}`;
/** Sales who also read the installments: the money tab is theirs to open. */
const MONEY_READER = [...ORDER_PERMISSION_SETS.salesStaff, PAYMENT_INSTALLMENT_PERMISSIONS.read];

const customLine = {
  lineId: "5e5e5e5e-0000-4000-8000-000000000002",
  sku: "CUP-PRINT-12OZ",
  quantity: 500,
  unitPrice: 4000,
  lineTotal: 2_000_000,
  reservationIds: ["7a7a7a7a-0000-4000-8000-000000000009"],
  designSnapshotId: "c0ffee00-0000-4000-8000-000000000001",
  designChecksum: "sha256:abc",
};

async function renderDetail(order: OrderDto, routes: Record<string, RouteHandler> = {}) {
  mockOrderApiGet(MONEY_READER, { [DETAIL_PATH]: () => order, ...routes });
  await act(async () => {
    renderOrderScreen(<OrderDetail params={Promise.resolve({ id: apiOrder.orderId })} />);
  });
}

afterEach(() => vi.restoreAllMocks());

/** Hàng dữ liệu của bảng lịch sử đơn (bỏ hàng tiêu đề). */
async function historyRows(history: HTMLElement): Promise<HTMLTableRowElement[]> {
  const rows = await within(history).findAllByRole("row");
  return rows.slice(1) as HTMLTableRowElement[];
}

describe("OrderDetail — dòng hàng sẵn / dòng in + giữ hàng", () => {
  it("docs 14 BR-02 / L9: dòng có design snapshot ghi 'In theo thiết kế'; không còn nhãn 'Hàng sẵn'", async () => {
    await renderDetail({ ...apiOrder, lines: [...apiOrder.lines, customLine] });

    const printed = await screen.findByRole("row", { name: new RegExp(customLine.sku) });
    expect(within(printed).getByText("In theo thiết kế")).toBeInTheDocument();
    const standard = screen.getByRole("row", { name: new RegExp(apiOrder.lines[0]?.sku ?? "") });
    expect(within(standard).queryByText("In theo thiết kế")).not.toBeInTheDocument();
    expect(screen.queryByText("Hàng sẵn")).not.toBeInTheDocument();
  });

  it("L9: cột 'Đã giữ' đọc thùng của lịch giao, không bao giờ hiện mã giữ hàng nội bộ (UUID)", async () => {
    await renderDetail({
      ...apiOrder,
      lines: [customLine, { ...customLine, lineId: "x", sku: "B", reservationIds: [] }],
    });

    await screen.findByRole("row", { name: new RegExp(customLine.sku) });
    expect(screen.queryByText(/phiếu giữ/)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain(customLine.reservationIds[0]);
  });
});

describe("OrderDetail — thanh toán / cọc / công nợ / huỷ", () => {
  /** Khối "Dòng hàng": bảng hàng và phí, tổng của đơn ngay dưới — giới hạn phạm vi (nhãn tiền có thể trùng chỗ khác). */
  async function linesPanel() {
    return within(await screen.findByRole("region", { name: "Dòng hàng" }));
  }

  it("4B-3: từng khoản phí là một dòng của bảng (phí khuôn kèm SKU); dưới bảng: tiền trước thuế, thuế, tổng có thuế theo BE", async () => {
    // Response thô (loại phí lạ chỉ có ở wire, chưa qua parse) — route ghi đè DETAIL_PATH
    const wire = {
      ...apiOrder,
      totalAmount: 2_376_000,
      netAmount: 2_200_000,
      taxAmount: 176_000,
      fees: [
        {
          kind: "PLATE_FEE",
          sku: "CUP-PRINT-12OZ",
          amount: 150_000,
          taxRate: 8,
          taxAmount: 12_000,
        },
        { kind: "SHIPPING_FEE", amount: 50_000, taxRate: 8, taxAmount: 4_000 },
        { kind: "INSURANCE_FEE", amount: 1_000 },
      ],
    };
    await renderDetail(apiOrder, { [DETAIL_PATH]: () => wire });

    const panel = await linesPanel();
    expect(panel.getByText("Tổng có thuế")).toBeInTheDocument();
    expect(panel.getByText(/^2\.376\.000/)).toBeInTheDocument();
    // BE `netAmount` đã gồm phí: tên nói rõ, từng khoản nằm trong bảng trên nó chứ không phải một số cộng thêm
    expect(panel.getByText("Tiền hàng và phí")).toBeInTheDocument();
    expect(panel.getByText(/^2\.200\.000/)).toBeInTheDocument();
    const fee = (name: RegExp) => panel.getByRole("row", { name });
    expect(fee(/Phí khuôn \/ bản in/)).toHaveTextContent(/CUP-PRINT-12OZ.*150\.000/);
    expect(fee(/Phí vận chuyển/)).toHaveTextContent(/50\.000/);
    // Loại phí BE thêm sau → nhãn chung, không lộ mã
    expect(fee(/Phí khác/)).toHaveTextContent(/1\.000/);
    expect(screen.queryByText(/INSURANCE_FEE/)).not.toBeInTheDocument();
    expect(panel.getByText("Thuế")).toBeInTheDocument();
    expect(panel.getByText(/^176\.000/)).toBeInTheDocument();
  });

  it("BE không gửi netAmount / taxAmount / fees → không dòng nào, không '0 ₫' bịa", async () => {
    await renderDetail(apiOrder);
    const panel = await linesPanel();
    expect(panel.getByText("Tổng có thuế")).toBeInTheDocument();
    expect(panel.queryByText(/^Tiền hàng/)).not.toBeInTheDocument();
    expect(panel.queryByText("Thuế")).not.toBeInTheDocument();
  });

  it("người không xem được giá (BE không gửi tổng): không có dòng tổng, không có ô tiền ở khung hồ sơ", async () => {
    await renderDetail({ ...apiOrder, totalAmount: null });
    const panel = await linesPanel();
    expect(panel.queryByText("Tổng có thuế")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Hồ sơ đơn hàng" })).queryByText("Tổng có thuế"),
    ).not.toBeInTheDocument();
  });

  it("không còn dòng cọc / công nợ suy từ field BE đã bỏ (paymentTerm, deposit*, creditTermDays)", async () => {
    await renderDetail({
      ...apiOrder,
      status: "ON_HOLD",
      paymentTerm: "CREDIT",
      creditTermDays: 30,
      holdReason: "CREDIT",
      depositRequired: 105_000,
    });
    await screen.findByRole("tab", { name: "Hợp đồng & thanh toán" });
    clickOrderDetailTab("Hợp đồng & thanh toán");

    expect(screen.queryByText("Tiền cọc")).not.toBeInTheDocument();
    expect(screen.queryByText(/nhận cọc/)).not.toBeInTheDocument();
    expect(screen.queryByText("Công nợ")).not.toBeInTheDocument();
    expect(screen.queryByText(/Kỳ hạn 30 ngày|Đã qua kiểm hạn mức/)).not.toBeInTheDocument();
  });

  it('đơn đã huỷ → nhãn lý do + ghi chú tách khỏi cột BE "CODE: ghi chú", không lộ mã', async () => {
    await renderDetail({
      ...apiOrder,
      status: "CANCELLED",
      // BE Order#cancel lưu `reason` = "CODE: ghi chú"
      cancellation: {
        reasonCode: "OUT_OF_STOCK",
        reason: "OUT_OF_STOCK: Hết phôi",
        retainedAmount: 0,
      },
    });
    // Đơn đã huỷ mở sẵn tab "Trả hàng & huỷ": vì sao huỷ, thoả thuận tiền
    expect(await screen.findByText("Hết hàng, không thể giao")).toBeInTheDocument();
    expect(screen.getByText("Hết phôi")).toBeInTheDocument();
    expect(screen.queryByText(/OUT_OF_STOCK/)).not.toBeInTheDocument();
  });

  it("đơn huỷ không ghi chú (reason = mã) → chỉ nhãn, không có dòng ghi chú trống / mã thô", async () => {
    await renderDetail({
      ...apiOrder,
      status: "CANCELLED",
      cancellation: {
        reasonCode: "CUSTOMER_REQUEST",
        reason: "CUSTOMER_REQUEST",
        retainedAmount: 0,
      },
    });
    expect(await screen.findByText("Khách yêu cầu")).toBeInTheDocument();
    expect(screen.queryByText("Ghi chú huỷ")).not.toBeInTheDocument();
    expect(screen.queryByText(/CUSTOMER_REQUEST/)).not.toBeInTheDocument();
  });

  it("mã lý do BE mới FE chưa có nhãn → vẫn đọc được, ghi chú tách đúng", async () => {
    await renderDetail({
      ...apiOrder,
      status: "CANCELLED",
      cancellation: {
        reasonCode: "FRAUD_REVIEW",
        reason: "FRAUD_REVIEW: kiểm tra lại",
        retainedAmount: 0,
      },
    });
    expect(await screen.findByText("FRAUD_REVIEW")).toBeInTheDocument();
    expect(screen.getByText("kiểm tra lại")).toBeInTheDocument();
  });

  it("L-5: chưa chọn kho → Kho xuất 'Chưa chọn' (không còn chữ 'release')", async () => {
    await renderDetail(apiOrder);
    expect((await screen.findByText("Kho xuất")).nextElementSibling).toHaveTextContent("Chưa chọn");
    expect(screen.queryByText("Chưa release")).not.toBeInTheDocument();
  });
});

describe("OrderDetail — lịch sử trạng thái", () => {
  it("GET /orders/{id}/history → cũ nhất trước (lịch sử đơn của develop), có lý do", async () => {
    await renderDetail(
      { ...apiOrder, status: "CONFIRMED" },
      {
        [`${DETAIL_PATH}/history`]: () => [
          { to: "PENDING_PAYMENT", occurredAt: "2026-09-07T03:15:00Z" },
          {
            from: "PENDING_PAYMENT",
            to: "CONFIRMED",
            reason: "Đã nhận đủ cọc",
            occurredAt: "2026-09-08T02:00:00Z",
          },
        ],
      },
    );
    await screen.findByRole("tab", { name: "Lịch sử" });
    clickOrderDetailTab("Lịch sử");

    const history = await screen.findByRole("region", { name: "Lịch sử đơn" });
    const items = await historyRows(history);
    expect(items).toHaveLength(2);
    expect(within(items[0] as HTMLElement).getByText("Đặt đơn")).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText("Đã nhận đủ cọc")).toBeInTheDocument();
  });

  it('bước huỷ: lý do BE "CODE: ghi chú" → "Khách yêu cầu: khách đổi ý"; lý do cũ tự do giữ nguyên', async () => {
    await renderDetail(
      { ...apiOrder, status: "CANCELLED" },
      {
        [`${DETAIL_PATH}/history`]: () => [
          { to: "PENDING_PAYMENT", occurredAt: "2026-09-07T03:15:00Z" },
          {
            from: "PENDING_PAYMENT",
            to: "CANCELLED",
            reason: "CUSTOMER_REQUEST: khách đổi ý",
            occurredAt: "2026-09-08T02:00:00Z",
          },
        ],
      },
    );
    await screen.findByRole("tab", { name: "Lịch sử" });
    clickOrderDetailTab("Lịch sử");

    const history = await screen.findByRole("region", { name: "Lịch sử đơn" });
    expect(await within(history).findByText("Khách yêu cầu: khách đổi ý")).toBeInTheDocument();
    expect(within(history).queryByText(/CUSTOMER_REQUEST/)).not.toBeInTheDocument();
  });
});

describe("OrderDetail — tab Thanh toán trước hợp đồng ký (bo-18)", () => {
  it("đơn Nháp: không dựng khối thanh toán / hoá đơn / hoàn tất, chỉ một dòng nói khi nào có", async () => {
    const settlement = vi.fn(() => <p>Khối thanh toán hoá đơn</p>);
    mockOrderApiGet(MONEY_READER, {
      [DETAIL_PATH]: () => ({ ...apiOrder, status: "DRAFT" }),
    });
    await act(async () => {
      renderOrderScreen(
        <OrderDetail
          params={Promise.resolve({ id: apiOrder.orderId })}
          settlementSlot={settlement}
        />,
      );
    });
    await screen.findByRole("tab", { name: "Hợp đồng & thanh toán" });
    clickOrderDetailTab("Hợp đồng & thanh toán");
    expect(
      await screen.findByText("Đợt thanh toán và hoá đơn có sau khi khách ký hợp đồng."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Khối thanh toán hoá đơn")).not.toBeInTheDocument();
  });

  it("đơn đã xác nhận: khối thanh toán / hoá đơn hiện như trước", async () => {
    const settlement = vi.fn(() => <p>Khối thanh toán hoá đơn</p>);
    mockOrderApiGet(MONEY_READER, {
      [DETAIL_PATH]: () => ({ ...apiOrder, status: "CONFIRMED" }),
    });
    await act(async () => {
      renderOrderScreen(
        <OrderDetail
          params={Promise.resolve({ id: apiOrder.orderId })}
          settlementSlot={settlement}
        />,
      );
    });
    await screen.findByRole("tab", { name: "Hợp đồng & thanh toán" });
    clickOrderDetailTab("Hợp đồng & thanh toán");
    expect(await screen.findByText("Khối thanh toán hoá đơn")).toBeInTheDocument();
  });
});
