/**
 * WF-05 giao lại (chốt 03/12/2026): phiếu nhập lô giao hoàn về (RTO) — kho nhận là kho đã xuất lô, tự điền, không chọn;
 * hàng hoàn không do lỗi bên vận chuyển về khu xuất chờ giao lại, thùng hư kho chọn đưa vào khu cách ly ngay trên phiếu.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage } from "@/test/api-screen";

import { ReturnReceiptDetail, ReturnReceiptList } from "..";
import { WAREHOUSE_GRANTS, mockReturnApi, renderReturnScreen } from "../__fixtures__/screen";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const WAREHOUSES = bePage([
  { id: "wh-1", prefix: "WH1", name: "Kho Bình Dương" },
  { id: "wh-2", prefix: "WH2", name: "Kho Long An" },
]);
const LAYOUT = {
  areas: [
    { code: "QC01", type: "QUARANTINE", name: "Cách ly", usable: true, locationCode: "WH1-QC01" },
    { code: "DSP01", type: "DISPATCH", name: "Xuất hàng", usable: true, locationCode: "WH1-DSP01" },
  ],
};
const SHIPMENTS = bePage([
  {
    shipmentId: "sh-1",
    code: "SO-1-S1",
    orderId: "ord-1",
    orderNumber: "SO-1",
    warehouseId: "wh-2",
    status: "RETURNED",
    packageCount: 2,
    failureReason: "CUSTOMER_ABSENT",
  },
]);

const rtoReceipt = (over: Record<string, unknown> = {}) => ({
  id: "gr-9",
  number: "GR-RET-0009",
  receiptType: "RETURN",
  status: "DRAFT",
  warehouseId: "wh-1",
  orderId: "ord-1",
  orderNumber: "SO-1",
  shipmentId: "sh-1",
  shipmentCode: "SO-1-S1",
  returnsToDispatchOrigin: true,
  receivedAt: "2026-12-03T03:00:00Z",
  cartons: [
    { lpn: "LPN-0001", sku: "SKU-CUP-01", quantity: 24, countedQuantity: 24 },
    { lpn: "LPN-0002", sku: "SKU-CUP-01", quantity: 24, countedQuantity: 24 },
  ],
  expectedCartons: [],
  version: 0,
  ...over,
});

describe("phiếu RTO: kho nhận là kho đã xuất lô giao", () => {
  it("chọn lô giao → kho nhận hiện sẵn, chỉ đọc; P7: khu cách ly bắt buộc, gửi kèm lô", async () => {
    const create = vi.fn((_body: unknown) => rtoReceipt());
    mockReturnApi(WAREHOUSE_GRANTS, {
      get: {
        "/goods-receipts/returns": () => bePage([]),
        "/returns": () => bePage([]),
        "/fulfillment/shipments": () => SHIPMENTS,
        "/warehouses": () => WAREHOUSES,
        "/warehouses/wh-2/layout": () => LAYOUT,
      },
      post: { "/goods-receipts/returns": (_p, body) => create(body) },
    });
    const user = userEvent.setup();
    renderReturnScreen(<ReturnReceiptList />, "?create=true");
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("radio", { name: /Lô giao bên vận chuyển hoàn về/ }));

    const warehouse = within(dialog).getByRole("textbox", { name: /Kho nhận/ });
    expect(warehouse).toHaveValue("Chọn lô giao để biết kho đã xuất");
    expect(within(dialog).queryByRole("combobox", { name: /Kho nhận/ })).toBeNull();

    await user.click(within(dialog).getByRole("combobox", { name: /Lô giao hoàn về/ }));
    await user.click(await screen.findByRole("option", { name: /SO-1-S1/ }));
    expect(warehouse).toHaveValue("Kho Long An");
    expect(warehouse).toHaveAttribute("readonly");
    // P7 (03 §4.2): mọi thùng hàng hoàn vào khu cách ly — ô khu cách ly bắt buộc, không còn "về khu xuất"
    // Kho chỉ có một khu cách ly → chọn sẵn
    expect(
      await within(dialog).findByRole("combobox", { name: /Khu cách ly/ }),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Lập phiếu" }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        shipmentId: "sh-1",
        quarantineLocationCode: "WH1-QC01",
      }),
    );
  });
});

// Phiếu mở trước P7 (`returnsToDispatchOrigin = true`, chỉ còn để đọc / làm nốt) vẫn hiện nơi nhập từng thùng
describe("phiếu RTO cũ (trước P7): nơi nhập từng thùng", () => {
  it("thùng về khu xuất mặc định; chọn khu cách ly cho thùng hư → PUT đúng thùng, đúng khu", async () => {
    const quarantine = vi.fn((_body: unknown) =>
      rtoReceipt({
        cartons: [
          { lpn: "LPN-0001", sku: "SKU-CUP-01", quantity: 24, countedQuantity: 24 },
          {
            lpn: "LPN-0002",
            sku: "SKU-CUP-01",
            quantity: 24,
            countedQuantity: 24,
            quarantineLocationCode: "WH1-QC01",
          },
        ],
      }),
    );
    mockReturnApi(WAREHOUSE_GRANTS, {
      get: {
        "/goods-receipts/returns/gr-9": () => rtoReceipt(),
        "/warehouses/wh-1/layout": () => LAYOUT,
      },
      put: {
        "/goods-receipts/returns/gr-9/cartons/LPN-0002/quarantine": (_p, body) => quarantine(body),
      },
    });
    const user = userEvent.setup();
    renderReturnScreen(<ReturnReceiptDetail id="gr-9" />);
    const pick = await screen.findByRole("combobox", { name: "Nơi nhập thùng LPN-0002" });
    expect(pick).toHaveTextContent("Khu xuất (chờ giao lại)");

    await user.click(pick);
    expect(screen.queryByRole("option", { name: /WH1-DSP01/ })).toBeNull();
    await user.click(await screen.findByRole("option", { name: "Cách ly · WH1-QC01" }));
    await waitFor(() =>
      expect(quarantine).toHaveBeenCalledWith({ quarantineLocationCode: "WH1-QC01" }),
    );
  });

  it("phiếu đã xác nhận: chỉ hiện nơi nhập, không có ô chọn", async () => {
    mockReturnApi(WAREHOUSE_GRANTS, {
      get: {
        "/goods-receipts/returns/gr-9": () =>
          rtoReceipt({
            status: "CLOSED",
            closedAt: "2026-12-03T04:00:00Z",
            cartons: [
              {
                lpn: "LPN-0002",
                sku: "SKU-CUP-01",
                quantity: 24,
                countedQuantity: 24,
                stockEntered: true,
                quarantineLocationCode: "WH1-QC01",
              },
            ],
          }),
      },
    });
    renderReturnScreen(<ReturnReceiptDetail id="gr-9" />);
    expect(await screen.findByText("Cách ly · WH1-QC01")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Nơi nhập thùng/ })).toBeNull();
  });
});
