import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROUTES,
  CARTON_PRINT_LABELS,
  PUTAWAY_TASK_PERMISSIONS,
  RECEIPT_COUNT_LABELS,
  TOAST_MESSAGES,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import {
  HCM_ID,
  RECEIPT_ID,
  apiHandoverReceipt,
  apiLine,
  apiPurchaseReceipt,
  apiReceipt,
  cartonLine,
} from "../__fixtures__/receipt";
import {
  RECEIPT_ROLE_PERMISSIONS as ROLES,
  mockReceiptApi,
  renderReceiptScreen,
} from "../__fixtures__/render";
import { ReceiptDetail } from "./ReceiptDetail";

import type { PermissionCode } from "@/lib/auth";
import type { GoodsReceiptApiDto } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

const PATH = `/goods-receipts/${RECEIPT_ID}`;
const LABEL = UI_LABELS.receipt;
const ACTION_BUTTONS = /Xác nhận nhập kho|Huỷ phiếu|Duyệt|Từ chối|Chuyển sang khu QC|Kết luận QC/;

function renderDetail(permissions: readonly PermissionCode[], receipt: GoodsReceiptApiDto) {
  const spies = mockReceiptApi(
    permissions,
    { [PATH]: () => receipt },
    {
      [`${PATH}/confirmation`]: () => ({ ...receipt, status: "IN_PUTAWAY" }),
      [`${PATH}/cancellation`]: () => ({ ...receipt, status: "CANCELLED" }),
    },
  );
  renderReceiptScreen(<ReceiptDetail id={RECEIPT_ID} />);
  return spies;
}

describe("ReceiptDetail — phiếu theo Đơn sản xuất (docs 03 §4.1)", () => {
  it("phiếu nháp + chỉ có quyền xem → vẫn hiện bảng 'Dòng kiểm đếm'", async () => {
    renderDetail(ROLES.reader, apiReceipt({ status: "DRAFT", lines: [apiLine()] }));
    expect(await screen.findByRole("heading", { name: LABEL.linesDraftTitle })).toBeInTheDocument();
  });

  it("hiện Đơn sản xuất, xưởng, người nhận và tiến độ thùng của dòng", async () => {
    renderDetail(ROLES.reader, apiReceipt({ status: "IN_PUTAWAY", lines: [apiLine()] }));
    // Mã Đơn sản xuất vừa ở thông tin phiếu vừa là lô của dòng (lô = mã Đơn sản xuất)
    expect(await screen.findAllByText("PO-HCM-0007")).toHaveLength(2);
    expect(screen.getByText("Xưởng Ánh Dương")).toBeInTheDocument();
    expect(screen.getByText("Nguyễn Văn Kho")).toBeInTheDocument();
    const table = within(screen.getByRole("region", { name: LABEL.linesConfirmedTitle })).getByRole(
      "table",
    );
    expect(
      within(table).getByRole("columnheader", { name: "Thùng theo đơn sản xuất" }),
    ).toBeInTheDocument();
    expect(within(table).getByText("4/10 thùng")).toBeInTheDocument();
    expect(within(table).getByText("phiếu này 2 thùng")).toBeInTheDocument();
    expect(within(table).getByText("còn 4 thùng")).toBeInTheDocument();
    expect(screen.queryByText(LABEL.legacyPurchase.title)).not.toBeInTheDocument();
  });

  it.each([
    ["NV kho", ROLES.warehouseStaff],
    ["Quản lý kho", ROLES.warehouseManager],
  ] as const)("Draft có dòng + %s → Xác nhận nhập kho và Huỷ phiếu", async (_role, permissions) => {
    renderDetail(permissions, apiReceipt({ lines: [apiLine()] }));
    expect(await screen.findByRole("button", { name: LABEL.action.confirm })).toBeEnabled();
    expect(screen.getByRole("button", { name: LABEL.action.cancel })).toBeEnabled();
  });

  it("nút Xác nhận nhập kho giữ nền brand ở dark mode (không mang nền dark của variant outline)", async () => {
    renderDetail(ROLES.warehouseManager, apiReceipt({ lines: [apiLine()] }));
    const confirm = await screen.findByRole("button", { name: LABEL.action.confirm });
    expect(confirm).toHaveClass("bg-brand", "text-ink-inverse");
    expect(confirm).not.toHaveClass("dark:bg-input/30");
  });

  it("Draft + chỉ đọc (thiếu UPDATE) → không nút thao tác, báo chỉ có quyền xem", async () => {
    renderDetail(ROLES.reader, apiReceipt({ lines: [apiLine()] }));
    expect(await screen.findByText(LABEL.noActions.viewOnly)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ACTION_BUTTONS })).not.toBeInTheDocument();
  });

  it("Draft chưa có dòng → nút xác nhận khoá kèm lý do", async () => {
    renderDetail(ROLES.warehouseStaff, apiReceipt());
    expect(await screen.findByRole("button", { name: LABEL.action.confirm })).toBeDisabled();
    expect(screen.getByText(LABEL.disabledReason.noLines)).toBeInTheDocument();
  });

  it("xác nhận qua ConfirmDialog → POST /confirmation", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ROLES.warehouseStaff, apiReceipt({ lines: [apiLine()] }));
    await user.click(await screen.findByRole("button", { name: LABEL.action.confirm }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: LABEL.action.confirm }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${PATH}/confirmation`, undefined));
  });

  describe("phiếu mở bằng bàn giao", () => {
    const H = RECEIPT_COUNT_LABELS.handover;
    /** Ly bàn giao 6 đếm được 2; nắp bàn giao 3 không đếm được thùng nào. */
    const counted = (status: GoodsReceiptApiDto["status"]) => {
      const receipt = apiHandoverReceipt({ status, lines: [apiLine()] });
      const [cup, ...rest] = receipt.handover;
      return { ...receipt, handover: cup ? [{ ...cup, countedCartons: 2 }, ...rest] : rest };
    };
    const rowsOf = (section: HTMLElement) =>
      within(section)
        .getAllByRole("row")
        .slice(1)
        .map((row) =>
          within(row)
            .getAllByRole("cell")
            .map((cell) => cell.textContent),
        );

    it("đã xác nhận → bàn giao, đã đếm, thiếu của từng SKU, kể cả SKU không đếm được thùng nào", async () => {
      renderDetail(ROLES.reader, counted("IN_PUTAWAY"));
      const section = await screen.findByRole("region", { name: H.title });
      expect(within(section).getByRole("columnheader", { name: H.short })).toBeInTheDocument();
      expect(rowsOf(section)).toEqual([
        ["CUP-PRINT-ACME-12OZ", "6", "2", "4"],
        ["LID-PRINT-ACME-90", "3", "0", "3"],
      ]);
      expect(screen.getByText("Trần Điều Phối")).toBeInTheDocument();
    });

    it("còn nháp → chưa nói thiếu vì kho chưa chốt số", async () => {
      renderDetail(ROLES.reader, counted("DRAFT"));
      const section = await screen.findByRole("region", { name: H.title });
      expect(within(section).queryByRole("columnheader", { name: H.short })).toBeNull();
    });

    it("xác nhận khi đếm thiếu → hộp thoại nói đã đếm bao nhiêu trên số bàn giao", async () => {
      const user = userEvent.setup();
      renderDetail(ROLES.warehouseStaff, counted("DRAFT"));
      await user.click(await screen.findByRole("button", { name: LABEL.action.confirm }));
      const dialog = await screen.findByRole("dialog");
      expect(dialog).toHaveTextContent(H.confirmShort(2, 9));
    });

    it("phiếu kho tự lập → không có mục Bàn giao", async () => {
      renderDetail(ROLES.reader, apiReceipt({ status: "IN_PUTAWAY", lines: [apiLine()] }));
      expect(
        await screen.findByRole("region", { name: LABEL.linesConfirmedTitle }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: H.title })).toBeNull();
    });
  });

  it("mở bằng ?highlight=<id dòng> (từ toast sau khi cất thùng): dòng đó nổi, URL được dọn", async () => {
    const lines = [apiLine({ id: "line-a" }), apiLine({ id: "line-b" })];
    mockReceiptApi(ROLES.reader, { [PATH]: () => apiReceipt({ status: "IN_PUTAWAY", lines }) }, {});
    renderReceiptScreen(<ReceiptDetail id={RECEIPT_ID} />, "?highlight=line-b");
    const table = within(
      await screen.findByRole("region", { name: LABEL.linesConfirmedTitle }),
    ).getByRole("table");
    await waitFor(() =>
      expect(table.querySelectorAll("tr[data-row-highlight='on']")).toHaveLength(1),
    );
    expect(table.querySelectorAll("tbody tr")).toHaveLength(2);
  });

  describe("toast sau khi xác nhận nhập kho (WF03: việc kế tiếp)", () => {
    async function confirmReceipt(permissions: readonly PermissionCode[]) {
      const user = userEvent.setup();
      const success = vi.spyOn(toast, "success").mockImplementation(() => undefined);
      const { post } = renderDetail(permissions, apiReceipt({ lines: [apiLine()] }));
      await user.click(await screen.findByRole("button", { name: LABEL.action.confirm }));
      const dialog = await screen.findByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: LABEL.action.confirm }));
      await waitFor(() => expect(post).toHaveBeenCalled());
      await waitFor(() => expect(success).toHaveBeenCalled());
      return success;
    }

    it("phiếu sang In Putaway + vào được màn Cất hàng → nút 'Cất hàng theo phiếu →' tới màn Cất hàng của kho, lọc theo phiếu", async () => {
      const success = await confirmReceipt([
        ...ROLES.warehouseStaff,
        PUTAWAY_TASK_PERMISSIONS.viewPage,
      ]);
      expect(success).toHaveBeenCalledWith(TOAST_MESSAGES.receipt.confirmed, undefined, {
        id: `receipt-confirmed:${RECEIPT_ID}`,
        action: {
          label: TOAST_MESSAGES.nextStep.openPutaway,
          href: ADMIN_ROUTES.warehouseMap.putawayForReceipt("HCM", RECEIPT_ID),
        },
      });
    });

    it("không vào được màn Cất hàng → toast thường, không nút", async () => {
      const success = await confirmReceipt(ROLES.warehouseStaff);
      expect(success).toHaveBeenCalledWith(TOAST_MESSAGES.receipt.confirmed, undefined, {
        id: `receipt-confirmed:${RECEIPT_ID}`,
        action: undefined,
      });
    });
  });

  it("huỷ phiếu nháp qua ConfirmDialog → POST /cancellation", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(ROLES.warehouseManager, apiReceipt({ lines: [apiLine()] }));
    await user.click(await screen.findByRole("button", { name: LABEL.action.cancel }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: LABEL.action.cancel }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${PATH}/cancellation`, undefined));
  });

  it("In Putaway: không nút mutating, không câu báo chờ cất, bảng có cột Chờ cất", async () => {
    renderDetail(
      ROLES.warehouseManager,
      apiReceipt({ status: "IN_PUTAWAY", lines: [apiLine({ quantityForPutaway: 100 })] }),
    );
    expect(await screen.findByRole("columnheader", { name: "Chờ cất" })).toBeInTheDocument();
    expect(screen.queryByText(/Đang chờ cất hàng/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ACTION_BUTTONS })).not.toBeInTheDocument();
    // Không có quyền vào màn Cất hàng → không có lối sang
    expect(
      screen.queryByRole("link", { name: LABEL.noActions.openPutaway }),
    ).not.toBeInTheDocument();
  });

  it("In Putaway + quyền xem Cất hàng → link sang nhiệm vụ cất hàng của phiếu (docs 05 §4.2)", async () => {
    renderDetail(
      [...ROLES.warehouseManager, PUTAWAY_TASK_PERMISSIONS.viewPage],
      apiReceipt({ status: "IN_PUTAWAY", lines: [apiLine()] }),
    );
    // Mã kho = prefix → vào thẳng tab theo kho, không qua route cũ chuyển hướng (#339)
    expect(await screen.findByRole("link", { name: LABEL.noActions.openPutaway })).toHaveAttribute(
      "href",
      `/admin/warehouse-map/HCM/putaway?receipt=${RECEIPT_ID}`,
    );
  });

  it("In Putaway, phiếu thiếu mã kho → route cũ tra id kho ra prefix (spec §5.5)", async () => {
    renderDetail(
      [...ROLES.warehouseManager, PUTAWAY_TASK_PERMISSIONS.viewPage],
      apiReceipt({ status: "IN_PUTAWAY", warehouseCode: null, lines: [apiLine()] }),
    );
    expect(await screen.findByRole("link", { name: LABEL.noActions.openPutaway })).toHaveAttribute(
      "href",
      `/admin/putaway?warehouse=${HCM_ID}&receipt=${RECEIPT_ID}`,
    );
  });

  it("Closed: không còn nút thao tác nào", async () => {
    renderDetail(ROLES.warehouseManager, apiReceipt({ status: "CLOSED", lines: [apiLine()] }));
    expect(await screen.findByText(/không còn thao tác/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ACTION_BUTTONS })).not.toBeInTheDocument();
  });

  it("Cancelled có dòng: hiện như kết quả kiểm đếm, không có cột chờ cất", async () => {
    renderDetail(ROLES.warehouseManager, apiReceipt({ status: "CANCELLED", lines: [apiLine()] }));
    expect(await screen.findByText(LABEL.linesCancelledDescription)).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Chờ cất" })).not.toBeInTheDocument();
  });

  it("phiếu không có dòng → báo chưa có dòng, không để bảng trống", async () => {
    renderDetail(ROLES.warehouseManager, apiReceipt({ status: "CANCELLED", lines: [] }));
    expect(await screen.findByText(LABEL.noCountLines)).toBeInTheDocument();
  });

  it("phiếu không tồn tại → màn không tìm thấy", async () => {
    mockReceiptApi(ROLES.warehouseManager, {
      [PATH]: () => {
        throw new ApiError(404, "GOODS_RECEIPT_NOT_FOUND", `No goods receipt ${RECEIPT_ID}`);
      },
    });
    renderReceiptScreen(<ReceiptDetail id={RECEIPT_ID} />);
    expect(await screen.findByText(LABEL.notFoundTitle)).toBeInTheDocument();
  });

  it("có VIEW_PAGE nhưng thiếu READ → không gọi API phiếu", async () => {
    const { get } = renderDetail(ROLES.viewOnly, apiReceipt());
    expect(await screen.findByText("Bạn không có quyền xem dữ liệu")).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === PATH)).toBe(false);
  });
});

describe("ReceiptDetail — In nhãn LPN ở đầu trang", () => {
  // Dòng có thùng hợp lệ (đơn vị CARTON, 2 thùng RECEIVING)
  const withCarton = () => apiReceipt({ status: "IN_PUTAWAY", lines: [cartonLine()] });

  it("có quyền in + phiếu có thùng còn hiệu lực → nút In nhãn LPN mở dialog in", async () => {
    const user = userEvent.setup();
    renderDetail(ROLES.warehouseStaff, withCarton());
    await user.click(
      await screen.findByRole("button", { name: CARTON_PRINT_LABELS.receiptAction }),
    );
    expect(await screen.findByText(CARTON_PRINT_LABELS.receiptDescription(2))).toBeInTheDocument();
  });

  it("không có quyền in nhãn → không có nút", async () => {
    renderDetail(ROLES.reader, withCarton());
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: CARTON_PRINT_LABELS.receiptAction }),
    ).not.toBeInTheDocument();
  });
});

describe("ReceiptDetail — phiếu mua hàng cũ (BE 4A-8)", () => {
  it("Draft: báo phiếu mua hàng cũ, chỉ còn nút huỷ — không xác nhận được", async () => {
    renderDetail(ROLES.warehouseManager, apiPurchaseReceipt());
    expect(await screen.findByText(LABEL.legacyPurchase.title)).toBeInTheDocument();
    expect(screen.getByText(LABEL.receiptType.PURCHASE)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: LABEL.action.cancel })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: LABEL.action.confirm })).not.toBeInTheDocument();
  });

  it("đã cất xong: chỉ xem, dòng không có tiến độ Đơn sản xuất", async () => {
    renderDetail(ROLES.warehouseManager, apiPurchaseReceipt({ status: "CLOSED" }));
    expect(await screen.findByText(LABEL.legacyPurchase.title)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ACTION_BUTTONS })).not.toBeInTheDocument();
    expect(screen.queryByText(/còn \d+/)).not.toBeInTheDocument();
  });
});
