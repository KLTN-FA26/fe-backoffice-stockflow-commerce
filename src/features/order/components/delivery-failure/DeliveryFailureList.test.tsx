/**
 * "Lô hàng hoàn về" (`/admin/orders/delivery-failures`, WF-05 BO-01): toolbar kiểu Vercel — trạng thái gửi BE, ô tìm +
 * lọc cột chạy ở FE trên mọi hồ sơ đã tải (BE trả cả danh sách, không phân trang).
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, QUOTE_PERMISSIONS, UI_LABELS } from "@/constants";
import { PAYMENT_RECEIPT_PERMISSIONS } from "@/constants/payment";

import { DeliveryFailureList } from "./DeliveryFailureList";

import { WF4_PERMISSION_SETS, callsTo } from "../../__fixtures__/wf4";
import { mockOrderApiGet, renderOrderScreen } from "../../__fixtures__/render";

import type { PermissionCode } from "@/lib/auth";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
  localStorage.clear();
});

const LIST_PATH = "/orders/delivery-failures";

const apiCase = (patch: Record<string, unknown> = {}) => ({
  caseId: "c-1",
  orderId: "o-1",
  orderNumber: "SO-20261101-000001",
  shipmentId: "s-1",
  receiptNumber: "RR-20261120-0001",
  failureReason: "REFUSED",
  failureNote: "Khách không nhận",
  status: "CANCELLED",
  closure: "RECORDED_ON_RETURN",
  openedAt: "2026-11-20T03:00:00Z",
  ...patch,
});

async function renderList(searchParams = "") {
  const spy = mockOrderApiGet(WF4_PERMISSION_SETS.sales, {
    [LIST_PATH]: () => [
      apiCase(),
      apiCase({
        caseId: "c-2",
        orderId: "o-2",
        orderNumber: "SO-20261101-000002",
        receiptNumber: "RR-20261121-0002",
        failureReason: "WRONG_ADDRESS",
        failureNote: null,
      }),
    ],
  });
  await act(async () => {
    renderOrderScreen(<DeliveryFailureList />, searchParams);
  });
  return spy;
}

const lastParams = (spy: Awaited<ReturnType<typeof renderList>>) =>
  (spy.mock.calls.findLast((c) => c[0] === LIST_PATH)?.[1] as { params: Record<string, unknown> })
    .params;

describe("Lô hàng hoàn về — toolbar + lọc", () => {
  it("không tiêu đề hiển thị, có ô tìm; mặc định không gửi status", async () => {
    const spy = await renderList();
    await screen.findByRole("link", { name: "SO-20261101-000002" });
    expect(screen.getByRole("heading", { level: 1, name: "Ca giao thất bại" })).toHaveClass(
      "sr-only",
    );
    expect(screen.getByRole("textbox", { name: /Tìm theo mã đơn/ })).toBeInTheDocument();
    expect(lastParams(spy).status).toBeUndefined();
  });

  it("trạng thái trên URL → gửi BE, chip Trạng thái có nút xoá", async () => {
    const spy = await renderList("?status=REDELIVERED");
    await screen.findByRole("link", { name: "SO-20261101-000001" });
    expect(lastParams(spy).status).toBe("REDELIVERED");
    expect(screen.getByRole("button", { name: "Xoá Trạng thái" })).toBeInTheDocument();
  });

  it("ô tìm + lọc cột Phiếu nhận thu hẹp dòng, KHÔNG gọi lại API", async () => {
    const spy = await renderList();
    await screen.findByRole("link", { name: "SO-20261101-000002" });
    const before = callsTo(spy, LIST_PATH);
    const user = userEvent.setup();

    await user.type(screen.getByRole("textbox", { name: /Tìm theo mã đơn/ }), "khong nhan");
    expect(screen.getByRole("link", { name: "SO-20261101-000001" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "SO-20261101-000002" })).not.toBeInTheDocument();

    await user.clear(screen.getByRole("textbox", { name: /Tìm theo mã đơn/ }));
    await user.click(screen.getByRole("button", { name: "Lọc lô giao" }));
    await user.type(screen.getByPlaceholderText("Tìm theo lô giao…"), "0002");
    expect(screen.queryByRole("link", { name: "SO-20261101-000001" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "SO-20261101-000002" })).toBeInTheDocument();
    expect(screen.getByText("Lô giao “0002”")).toBeInTheDocument();
    expect(callsTo(spy, LIST_PATH)).toBe(before);
  });
});

/**
 * "Quá hạn trả lời" nằm trong bảng "Bộ lọc" (data-table-mode-a §2): mở "Bộ lọc" nếu chưa mở rồi trả về dòng lựa chọn.
 */
async function filterOption(name: string) {
  if (!screen.queryByRole("option", { name }))
    await userEvent.setup().click(screen.getByRole("button", { name: "Bộ lọc" }));
  return screen.findByRole("option", { name });
}
const ticked = async (name: string) => within(await filterOption(name)).getByRole("checkbox");
/** "Khách của tôi" là công tắc trên thanh, như danh sách báo giá. */
const mineSwitch = () => screen.findByRole("switch", { name: "Khách của tôi" });

describe("Lô hàng hoàn về — responsibleToMe và số đếm (HOP-DONG-API-1 §C-Q Q-6, Q-7)", () => {
  const COUNT_PATH = "/orders/delivery-failures/count";

  it("link của ô 'Giao hàng cần quyết định' (?status=OPEN&responsibleToMe=true) → gửi nguyên hai tham số; chưa chạm trần thì không hỏi số đếm", async () => {
    const spy = await renderList("?status=OPEN&responsibleToMe=true");
    await screen.findByText("SO-20261101-000001");
    expect(lastParams(spy)).toMatchObject({ status: "OPEN", responsibleToMe: true });
    expect(await mineSwitch()).toBeChecked();
    expect(callsTo(spy, COUNT_PATH)).toBe(0);
  });

  it("tick 'Khách của tôi' → gọi lại với responsibleToMe=true; mặc định không gửi", async () => {
    const spy = await renderList();
    await screen.findByText("SO-20261101-000001");
    expect(lastParams(spy).responsibleToMe).toBeUndefined();
    await userEvent.setup().click(await mineSwitch());
    await vi.waitFor(() => expect(lastParams(spy).responsibleToMe).toBe(true));
  });

  it("danh sách chạm trần 200 → hỏi tổng thật cùng bộ lọc (Q-7) và nói 200 / tổng", async () => {
    const cases = Array.from({ length: 200 }, (_, i) =>
      apiCase({ caseId: `c-${i}`, orderId: `o-${i}`, orderNumber: `SO-${i}` }),
    );
    const spy = mockOrderApiGet(WF4_PERMISSION_SETS.sales, {
      [LIST_PATH]: () => cases,
      [COUNT_PATH]: () => ({ count: 250 }),
    });
    await act(async () => {
      renderOrderScreen(<DeliveryFailureList />, "?responsibleToMe=true");
    });
    expect(await screen.findByText(/Đang hiện 200 \/ 250 ca đổi gần nhất/)).toBeInTheDocument();
    const countCall = spy.mock.calls.find(([url]) => url === COUNT_PATH);
    expect((countCall?.[1] as { params: unknown }).params).toEqual({
      status: undefined,
      responsibleToMe: true,
    });
  });
});

describe("Lô hàng hoàn về — Quá hạn trả lời + cột D58 (§2.A)", () => {
  it("link của ô 'Hàng hoàn quá hạn trả lời' (?status=OPEN&overdue=true) → gửi overdue=true, ô Quá hạn trong Bộ lọc đã tick, có chip", async () => {
    const spy = await renderList("?status=OPEN&overdue=true");
    await screen.findByText("SO-20261101-000001");
    expect(lastParams(spy)).toMatchObject({ status: "OPEN", overdue: true });
    expect(await ticked("Chỉ ca quá hạn")).toBeChecked();
    expect(screen.getByRole("button", { name: "Xoá Quá hạn" })).toBeInTheDocument();
  });

  it("mặc định không gửi overdue; tick 'Chỉ ca quá hạn' trong Bộ lọc → gọi lại với overdue=true", async () => {
    const spy = await renderList();
    await screen.findByText("SO-20261101-000001");
    expect(lastParams(spy).overdue).toBeUndefined();
    await userEvent.setup().click(await filterOption("Chỉ ca quá hạn"));
    await vi.waitFor(() => expect(lastParams(spy).overdue).toBe(true));
  });

  it("ca chờ quyết: hạn hiện NGÀY CUỐI, huy hiệu Quá hạn, phí giao lại", async () => {
    mockOrderApiGet(WF4_PERMISSION_SETS.sales, {
      [LIST_PATH]: () => [
        apiCase({
          status: "OPEN",
          closure: undefined,
          awaitingDecision: true,
          decisionDueAt: "2026-11-18T17:00:00Z",
          replyDays: 7,
          overdue: true,
          redeliveryFeeNet: 500000,
        }),
      ],
    });
    await act(async () => {
      renderOrderScreen(<DeliveryFailureList />, "?status=OPEN");
    });
    expect(await screen.findByText("hết ngày 18/11/2026 (7 ngày)")).toBeInTheDocument();
    // chip "Quá hạn" của thanh cấu hình cũng có chữ này — chỉ xét huy hiệu trong bảng
    expect(within(screen.getByRole("table")).getByText("Quá hạn")).toBeInTheDocument();
    expect(screen.getByText(/chưa VAT/)).toBeInTheDocument();
  });
});

describe("Ca giao thất bại — dòng ca P7 (docs 17 §4.15)", () => {
  it("shipment, giao thất bại lần đầu, hạn trả lời, quyết định đang hiệu lực, phí, nhóm lỗi, trạng thái", async () => {
    mockOrderApiGet(WF4_PERMISSION_SETS.sales, {
      [LIST_PATH]: () => [
        apiCase({
          legacy: false,
          shipmentCode: "SH-20261210-0007",
          receiptNumber: undefined,
          status: "REDELIVERY",
          closure: undefined,
          openedAt: undefined,
          firstFailedOn: "2026-12-10",
          replyDueOn: "2026-12-17",
          faultGroup: "CUSTOMER",
          decisions: [
            {
              decisionId: "d-1",
              seq: 1,
              decision: "REDELIVER_WITH_NEXT_BATCH",
              travelsWithBatchSeq: 3,
              redeliveryFee: 400000,
              decidedAt: "2026-12-11T03:00:00Z",
            },
          ],
        }),
      ],
    });
    await act(async () => {
      renderOrderScreen(<DeliveryFailureList />);
    });
    const table = await screen.findByRole("table");
    expect(await within(table).findByText("SH-20261210-0007")).toBeInTheDocument();
    expect(within(table).getByText("10/12/2026")).toBeInTheDocument();
    expect(within(table).getByText("17/12/2026")).toBeInTheDocument();
    expect(within(table).getByText("Giao kèm đợt sau (đợt 3)")).toBeInTheDocument();
    expect(within(table).getByText(/chưa VAT/)).toBeInTheDocument();
    expect(within(table).getByText("Đang giao lại")).toBeInTheDocument();
    expect(within(table).getByText("Do khách")).toBeInTheDocument();
  });
});

describe("Ca giao thất bại — của khách nào, mở ra đâu", () => {
  const CUSTOMER_ID = "0b2c3d4e-5f60-4a1b-8c2d-3e4f5a6b7c8d";
  const named = (patch: Record<string, unknown> = {}) =>
    apiCase({
      customerId: CUSTOMER_ID,
      customerName: "Công ty Sao Mai",
      customerCode: "0312345678",
      ...patch,
    });

  async function renderAs(permissions: PermissionCode[]) {
    mockOrderApiGet(permissions, {
      [LIST_PATH]: () => [
        named(),
        named({
          caseId: "c-2",
          orderId: "o-2",
          orderNumber: "SO-20261101-000002",
          customerName: "Công ty Hoà Bình",
        }),
      ],
    });
    await act(async () => {
      renderOrderScreen(<DeliveryFailureList />);
    });
  }

  const accountant = [...WF4_PERMISSION_SETS.accountant, PAYMENT_RECEIPT_PERMISSIONS.create];
  const headers = () => screen.getAllByRole("columnheader").map((cell) => cell.textContent);

  it("ba vai văn phòng có cột khách; mã lô giao và nhóm lỗi tắt sẵn, bật được", async () => {
    await renderAs(accountant);
    await screen.findByText("SO-20261101-000001");
    expect(headers()).toContain("Khách hàng");
    expect(headers()).not.toContain("Lô giao");
    expect(headers()).not.toContain("Nhóm lỗi");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: UI_LABELS.listToolbar.columns }));
    await user.click(await screen.findByRole("option", { name: "Nhóm lỗi" }));
    expect(headers()).toContain("Nhóm lỗi");
  });

  it("vai khác (kho, điều phối) giữ các cột cũ, khách bật được", async () => {
    await renderAs([ORDER_PERMISSIONS.read, ORDER_PERMISSIONS.viewPage]);
    await screen.findByText("SO-20261101-000001");
    expect(headers()).toContain("Lô giao");
    expect(headers()).toContain("Nhóm lỗi");
    expect(headers()).not.toContain("Khách hàng");
  });

  it("mã đơn và cả dòng mở thẳng khối ca của đơn; tên khách mở trang khách", async () => {
    await renderAs(accountant);
    expect(await screen.findByRole("link", { name: "SO-20261101-000001" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.orders.deliveryFailureCases("o-1"),
    );
    expect(screen.getByRole("link", { name: "Công ty Sao Mai" })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.customers.detail(CUSTOMER_ID),
    );
    await userEvent.setup().click(screen.getAllByText("Khách không nhận")[0] as HTMLElement);
    expect(push).toHaveBeenCalledWith(ADMIN_ROUTES.orders.deliveryFailureCases("o-1"));
  });

  it("lọc theo khách trên header cột thu hẹp dòng", async () => {
    await renderAs([...WF4_PERMISSION_SETS.sales, QUOTE_PERMISSIONS.create]);
    await screen.findByText("SO-20261101-000002");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Lọc khách hàng" }));
    await user.type(screen.getByPlaceholderText("Tìm theo khách hàng…"), "hoa binh");
    expect(screen.queryByText("SO-20261101-000001")).toBeNull();
    expect(screen.getByText("Khách hàng “hoa binh”")).toBeInTheDocument();
  });
});

describe("Lô hàng hoàn về — chuẩn danh sách ERP", () => {
  it("lọc Quá hạn trên header cột Hạn trả lời; không còn công tắc rời; mã đơn là link mở đơn", async () => {
    const spy = await renderList();
    await screen.findByText("SO-20261101-000001");
    expect(screen.queryByRole("switch", { name: /quá hạn/i })).toBeNull();
    const due = screen.getByRole("columnheader", { name: /^Hạn trả lời/ });
    await userEvent.setup().click(within(due).getByRole("button", { name: "Lọc hạn trả lời" }));
    await userEvent.setup().click(await screen.findByRole("option", { name: "Chỉ ca quá hạn" }));
    await vi.waitFor(() => expect(lastParams(spy).overdue).toBe(true));
    expect(screen.getByRole("link", { name: "SO-20261101-000001" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Thao tác" })).toBeNull();
  });

  it("thanh cấu hình chỉ có chip đang bật (không còn 'Tất cả / Chưa nhập')", async () => {
    await renderList();
    await screen.findByText("SO-20261101-000001");
    expect(screen.queryByText("Search trong cột")).toBeNull();
    expect(screen.queryByText("Tìm trong cột")).toBeNull();
    expect(screen.queryByText("Tất cả khách")).toBeNull();
  });
});

describe("Lô hàng hoàn về — mọi hồ sơ mở ở 'Tất cả' (WF05: kể cả Kinh doanh)", () => {
  /** Quyền đặc trưng của hồ sơ Kinh doanh: lập báo giá (§E1). */
  const SALES_PROFILE: PermissionCode[] = [...WF4_PERMISSION_SETS.sales, QUOTE_PERMISSIONS.create];

  async function renderAs(
    permissions: typeof SALES_PROFILE,
    searchParams = "",
    rows: unknown[] = [],
  ) {
    const spy = mockOrderApiGet(permissions, { [LIST_PATH]: () => rows });
    await act(async () => {
      renderOrderScreen(<DeliveryFailureList />, searchParams);
    });
    return spy;
  }
  const allParams = (spy: Awaited<ReturnType<typeof renderAs>>) =>
    spy.mock.calls
      .filter((c) => c[0] === LIST_PATH)
      .map((c) => {
        const { status, responsibleToMe } = (c[1] as { params: Record<string, unknown> }).params;
        return { status, responsibleToMe };
      });

  it("Sale: lần gọi đầu không có tham số nào (mọi trạng thái, mọi khách); 'Khách của tôi' tắt; không thanh 'Đặt lại'", async () => {
    const spy = await renderAs(SALES_PROFILE);
    expect(await screen.findByText("Chưa có ca giao thất bại")).toBeInTheDocument();
    const calls = allParams(spy);
    expect(calls.length).toBeGreaterThan(0);
    for (const params of calls)
      expect(params).toEqual({ status: undefined, responsibleToMe: undefined });
    expect(await mineSwitch()).not.toBeChecked();
    const reset = screen.queryByRole("button", { name: "Đặt lại" });
    if (reset) expect(reset).toBeDisabled();
  });

  it("Sale: cột Lô giao tắt sẵn, bật lại được; hồ sơ khác vẫn thấy", async () => {
    const rows = [apiCase({ status: "OPEN", closure: null })];
    await renderAs(SALES_PROFILE, "", rows);
    await screen.findByText("SO-20261101-000001");
    expect(screen.queryByRole("columnheader", { name: /^Lô giao/ })).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await user.click(await screen.findByRole("option", { name: /Lô giao/ }));
    expect(screen.getByRole("columnheader", { name: /^Lô giao/ })).toBeInTheDocument();
  });

  it("Sale bật 'Khách của tôi' → gọi lại với responsibleToMe=true; 'Đặt lại' về mặc định (tắt)", async () => {
    const spy = await renderAs(SALES_PROFILE, "", [apiCase({ status: "OPEN", closure: null })]);
    await screen.findByText("SO-20261101-000001");
    const user = userEvent.setup();
    await user.click(await mineSwitch());
    await vi.waitFor(() =>
      expect(allParams(spy).at(-1)).toEqual({ status: undefined, responsibleToMe: true }),
    );
    await user.click(screen.getByRole("button", { name: "Đặt lại" }));
    await vi.waitFor(async () => expect(await mineSwitch()).not.toBeChecked());
    expect(await screen.findByText("SO-20261101-000001")).toBeInTheDocument();
  });

  it("Sale vào bằng link của ô 'Giao hàng cần quyết định' (?status=OPEN) → vẫn lọc ca chờ quyết", async () => {
    const spy = await renderAs(SALES_PROFILE, "?status=OPEN");
    await vi.waitFor(() =>
      expect(allParams(spy).at(-1)).toEqual({ status: "OPEN", responsibleToMe: undefined }),
    );
  });

  it("hàng giữ đúng thứ tự BE trả (đổi gần nhất trước), không sắp lại theo ngày mở ca", async () => {
    await renderAs(SALES_PROFILE, "", [
      apiCase({
        caseId: "c-new",
        orderNumber: "SO-20261101-000009",
        openedAt: "2026-11-01T03:00:00Z",
      }),
      apiCase({
        caseId: "c-old",
        orderNumber: "SO-20261101-000008",
        openedAt: "2026-11-25T03:00:00Z",
      }),
    ]);
    await screen.findByText("SO-20261101-000009");
    const numbers = screen.getAllByText(/^SO-20261101-00000[89]$/).map((el) => el.textContent);
    expect(numbers).toEqual(["SO-20261101-000009", "SO-20261101-000008"]);
  });

  it("hồ sơ khác (kho, kế toán): mọi trạng thái, mọi khách như Kinh doanh", async () => {
    const spy = await renderAs(WF4_PERMISSION_SETS.accountant);
    await screen.findByText("Chưa có ca giao thất bại");
    expect(allParams(spy)).toEqual([{ status: undefined, responsibleToMe: undefined }]);
  });
});
