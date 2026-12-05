import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  PICK_LINE_ERROR_MESSAGES as LE,
  PICK_LINE_LABELS as L,
  PICK_SHEET_LABELS as PS,
  UI_LABELS,
} from "@/constants";
import { ApiError } from "@/lib/api/error";
import { toast } from "@/components/shared/Toast";

import {
  LPN_1,
  LPN_2,
  LPN_3,
  PICK_LINE_1,
  PICK_LINE_2,
  PICK_LINE_3,
  apiPickLines,
} from "../__fixtures__/pick-lines";
import {
  WALK_ALL,
  linePath,
  openStop,
  renderPickingDetail as renderDetail,
  scanWalkLpn,
} from "../__fixtures__/picking-detail";
import {
  IDENTITIES,
  mockFulfillmentApi,
  renderFulfillmentScreen,
  scanCode,
} from "../__fixtures__/render";
import {
  OTHER_PICKER_ID,
  TASK_ID,
  apiTask,
  apiTaskLines,
  bePage,
  pickedTask,
} from "../__fixtures__/task";
import { PickingDetail } from "./PickingDetail";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace }) }));

afterEach(() => vi.restoreAllMocks());

const { fulfillment } = UI_LABELS;
const { action, noActions } = fulfillment;
const PATH = `/fulfillment/tasks/${TASK_ID}`;

const confirmPath = (lineId: string) => linePath(lineId, "confirmation");
/** Dòng lấy hàng theo trạng thái (cùng thứ tự fixture) — PICKED thì đủ SL. */
const linesWith = (
  statuses: ("OPEN" | "STAGED" | "PICKED" | "SHORT" | "CANCELLED" | "PUT_BACK")[],
) =>
  apiPickLines().map((line, index) => {
    const status = statuses[index] ?? line.status;
    return {
      ...line,
      status,
      pickedQty: status === "PICKED" || status === "STAGED" ? line.allocatedQty : 0,
      shortQty: status === "SHORT" || status === "CANCELLED" ? line.allocatedQty : 0,
    };
  });

describe("PickingDetail — action-gating theo trạng thái + quyền + vai trò + người được gán", () => {
  it("NV kho được gán, Pending: Bắt đầu lấy hàng → xác nhận → POST picking-start không body", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(IDENTITIES.warehouseStaff, apiTask());

    // Bấm một lần là bắt đầu — không hộp xác nhận (S14-8)
    await user.click(await screen.findByRole("button", { name: action.startPicking }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await waitFor(() => expect(post).toHaveBeenCalledWith(`${PATH}/picking-start`, undefined));
    // Sau khi tải lại: sang bảng chọn thùng cho lượt lấy; chưa đủ dòng nên chưa có Hoàn tất
    expect(await screen.findByRole("button", { name: L.startPick(0) })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: action.startPicking })).toBeNull();
    expect(screen.queryByRole("button", { name: action.completePicking })).toBeNull();
    // NV kho không được gán lại
    expect(screen.queryByRole("button", { name: action.assign })).toBeNull();
  });

  it("đủ dòng PICKED/CANCELLED → Hoàn tất, ConfirmDialog → POST picking-completion", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(IDENTITIES.warehouseStaff, apiTask({ pickStatus: "PICKING" }), {
      lines: linesWith(["PICKED", "CANCELLED", "PICKED"]),
    });

    await user.click(await screen.findByRole("button", { name: action.completePicking }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: action.completePicking,
      }),
    );
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${PATH}/picking-completion`, undefined));
    expect(await screen.findByText(/không còn thao tác lấy hàng/)).toBeInTheDocument();
  });

  it("còn dòng chưa lấy → không có nút Hoàn tất; tiến độ ở bảng, không lặp thẻ trạng thái", async () => {
    renderDetail(IDENTITIES.warehouseStaff, apiTask({ pickStatus: "PICKING" }), {
      lines: linesWith(["PICKED", "OPEN", "OPEN"]),
    });
    expect(await screen.findByText(L.progress(1, 3))).toBeInTheDocument();
    expect(screen.queryByText(L.openLeft(2))).toBeNull();
    expect(screen.queryByRole("button", { name: action.completePicking })).toBeNull();
    expect(screen.queryByText(L.allPicked)).toBeNull();
  });

  it("không tải được dòng lấy hàng → báo lỗi tải ở bảng, không có Hoàn tất (không phải 'chỉ xem')", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderDetail(IDENTITIES.warehouseStaff, apiTask({ pickStatus: "PICKING" }), {
      pickLines: () => {
        throw new ApiError(503, "SERVICE_UNAVAILABLE", "down");
      },
    });
    expect(await screen.findByText(L.loadError)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: action.completePicking })).toBeNull();
    expect(screen.queryByText(noActions.viewOnly)).toBeNull();
  });

  it("task đang lấy mà chưa có dòng (mở trước khi có lấy hàng theo dòng) → báo chưa lập dòng, không có Hoàn tất; người được gán bấm Tạo danh sách dòng → POST picking-start", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING", lines: apiTaskLines }),
      { lines: [] },
    );
    expect(await screen.findByText(L.linesNotPlanned)).toBeInTheDocument();
    expect(screen.queryByText(L.noLines)).toBeNull();
    expect(screen.queryByRole("button", { name: action.completePicking })).toBeNull();
    await user.click(screen.getByRole("button", { name: L.planLines }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${PATH}/picking-start`, undefined));
  });

  it("task đang lấy chưa có dòng, người xem không được gán và không làm thay được → chỉ báo, không có nút tạo danh sách", async () => {
    renderDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING", lines: apiTaskLines, assignedUserId: OTHER_PICKER_ID }),
      { lines: [] },
    );
    expect(await screen.findByText(L.linesNotPlanned)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.planLines })).toBeNull();
  });

  it("task đang lấy, đơn không còn dòng hàng sẵn để lấy → câu 'chưa có dòng lấy hàng nào' và vẫn hoàn tất được", async () => {
    renderDetail(
      IDENTITIES.warehouseStaff,
      apiTask({
        pickStatus: "PICKING",
        lines: apiTaskLines.filter((line) => line.printLine),
      }),
      { lines: [] },
    );
    expect(await screen.findByText(L.noLines)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: action.completePicking })).toBeInTheDocument();
  });

  it("thùng hư bị loại ở trạm kiểm rồi lấy bù: dòng Put Back không chặn — vẫn có nút Hoàn tất lấy hàng (BE requireAllPicked coi Put Back là xong)", async () => {
    renderDetail(IDENTITIES.warehouseStaff, apiTask({ pickStatus: "PICKING" }), {
      lines: linesWith(["PUT_BACK", "PUT_BACK", "PICKED"]),
    });
    expect(await screen.findByText(L.allPicked)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: action.completePicking })).toBeInTheDocument();
  });

  it("còn dòng thiếu → báo đơn tạm giữ chờ phân bổ lại, không có Hoàn tất", async () => {
    renderDetail(IDENTITIES.warehouseStaff, apiTask({ pickStatus: "PICKING" }), {
      lines: linesWith(["PICKED", "SHORT", "PICKED"]),
    });
    expect(await screen.findByText(L.onHoldForShort(1))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: action.completePicking })).toBeNull();
    expect(screen.queryByText(L.allPicked)).toBeNull();
  });

  it("quản lý kho không được gán, task Pending: Gán lại + Bắt đầu lấy hàng làm thay (BE requireWorker)", async () => {
    renderDetail(IDENTITIES.warehouseManager, apiTask({ assignedUserId: OTHER_PICKER_ID }));
    expect(await screen.findByRole("button", { name: action.assign })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: action.startPicking })).toBeInTheDocument();
  });

  it("quản lý kho không được gán, task đang lấy hàng → chọn thùng được, hộp quét có Báo thiếu thùng, làm thay NV được gán", async () => {
    const user = userEvent.setup();
    renderDetail(
      IDENTITIES.warehouseManager,
      apiTask({ assignedUserId: OTHER_PICKER_ID, pickStatus: "PICKING" }),
      { searchParams: WALK_ALL },
    );
    const dialog = await openStop(user, "HN-A01-01-01-A");
    expect(within(dialog).getByText(L.confirmTitle(1))).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: L.shortAction })).toBeInTheDocument();
    expect(screen.queryByText(L.onlyAssignee)).toBeNull();
    expect(screen.queryByText(noActions.notAssignee)).toBeNull();
  });

  it("NV kho không được gán, task đang lấy hàng → giải thích chỉ người được gán thao tác", async () => {
    renderDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ assignedUserId: OTHER_PICKER_ID, pickStatus: "PICKING" }),
    );
    expect(await screen.findByText(noActions.notAssignee)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: action.completePicking })).toBeNull();
    expect(screen.queryByRole("button", { name: action.assign })).toBeNull();
  });

  it("điều phối đơn: Gán lại khi Pending, không có nút lấy hàng", async () => {
    renderDetail(
      IDENTITIES.orderCoordinator,
      { ...apiTask(), lines: apiTaskLines },
      "coordinator-id",
    );
    expect(await screen.findByRole("button", { name: action.assign })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: action.startPicking })).toBeNull();
    // Dòng hàng đi kèm task (SCRUM-466) — không phụ thuộc quyền đọc đơn; gộp vào khung hồ sơ theo SKU
    const summary = (await screen.findByText(L.cartonSummary)).parentElement as HTMLElement;
    expect(within(summary).getByText("TEE-BLK-M")).toBeInTheDocument();
  });

  it("task đã huỷ → không render nút mutating nào", async () => {
    renderDetail(
      IDENTITIES.warehouseManager,
      apiTask({ pickStatus: "CANCELLED", packStatus: "CANCELLED" }),
    );
    expect(await screen.findByText(/không còn thao tác\./)).toBeInTheDocument();
    for (const label of [action.assign, action.startPicking, action.completePicking]) {
      expect(screen.queryByRole("button", { name: label })).toBeNull();
    }
  });

  it("đã lấy xong: không còn thao tác lấy hàng, có lối sang trạm đóng gói", async () => {
    renderDetail(IDENTITIES.warehouseStaff, pickedTask());
    expect(
      await screen.findByRole("link", { name: new RegExp(action.openPacking) }),
    ).toHaveAttribute("href", `/admin/warehouse-map/HCM/packing/${TASK_ID}`);
    expect(screen.queryByRole("button", { name: action.completePicking })).toBeNull();
  });
});

describe("PickingDetail — dữ liệu phụ trợ và lỗi", () => {
  it("dòng hàng lấy từ task (tiến độ theo SKU, đếm bằng thùng), không gọi /orders", async () => {
    const { get } = renderDetail(IDENTITIES.warehouseStaff, {
      ...apiTask(),
      lines: apiTaskLines,
    });
    const summary = (await screen.findByText(L.cartonSummary)).parentElement as HTMLElement;
    expect(within(summary).getByText("TEE-BLK-M")).toBeInTheDocument();
    expect(within(summary).getByText("MUG-WHT-11")).toBeInTheDocument();
    // Dòng tuỳ chỉnh không lấy từ kệ (BR-06) → ghi loại dòng thay số thùng
    expect(within(summary).getByText(fulfillment.orderLines.printLine)).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).startsWith("/orders"))).toBe(false);
  });

  it("nhiệm vụ chưa kèm dòng → không có khối tiến độ theo SKU", async () => {
    renderDetail(IDENTITIES.warehouseStaff, apiTask());
    expect(await screen.findByRole("button", { name: action.startPicking })).toBeInTheDocument();
    expect(screen.queryByText(L.cartonSummary)).toBeNull();
  });

  it("số đơn ở ô Đơn hàng của Thông tin task lấy từ task", async () => {
    renderDetail(IDENTITIES.warehouseStaff, apiTask({ orderNumber: "SO-20261010-000431" }));
    expect(await screen.findByText("SO-20261010-000431")).toBeInTheDocument();
  });

  it("BE trả 404 (task không được gán cho người gọi) → màn không tìm thấy, không có nút thử lại", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const spies = mockFulfillmentApi(IDENTITIES.warehouseStaff, {
      [PATH]: () => {
        throw new ApiError(404, "NOT_FOUND", "Resource not found");
      },
    });
    renderFulfillmentScreen(<PickingDetail id={TASK_ID} />);
    expect(await screen.findByText(fulfillment.notFoundTitle)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: UI_LABELS.common.retry })).toBeNull();
    expect(spies.post).not.toHaveBeenCalled();
  });

  it("BE PICKED hiện đúng tên BE (Picked → Đã lấy), không đổi sang tên docs", async () => {
    renderDetail(IDENTITIES.warehouseStaff, pickedTask());
    // Trạng thái ở đầu trang, thẻ thao tác và bước cuối của vòng đời đều dùng tên BE
    expect((await screen.findAllByText("Đã lấy")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Hoàn tất")).toBeNull();
  });

  it("lỗi 409 khi bắt đầu (nhiệm vụ đã đổi ở nơi khác) → không dialog, tải lại nhiệm vụ", async () => {
    const user = userEvent.setup();
    const spies = mockFulfillmentApi(
      IDENTITIES.warehouseStaff,
      { [PATH]: () => apiTask() },
      {
        [`${PATH}/picking-start`]: () => {
          throw new ApiError(409, "CONFLICT", "Conflicting state");
        },
      },
    );
    renderFulfillmentScreen(<PickingDetail id={TASK_ID} />);
    await user.click(await screen.findByRole("button", { name: action.startPicking }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const detailCalls = () => spies.get.mock.calls.filter(([url]) => url === PATH).length;
    await waitFor(() => expect(detailCalls()).toBeGreaterThan(1));
  });
});

describe("PickingDetail — xác nhận dòng lấy hàng chỉ bằng LPN của thùng (PICK-LPN-0303, docs 07 §4.2, BR-04, BR-10)", () => {
  const picking = () => apiTask({ pickStatus: "PICKING" });
  /** Vào thẳng màn đi lượt "lấy tất cả" (người được gán). */
  const walk = (options: Parameters<typeof renderDetail>[2] = {}) =>
    renderDetail(IDENTITIES.warehouseStaff, picking(), {
      ...(typeof options === "string" ? { userId: options } : options),
      searchParams: WALK_ALL,
    });
  /** Mở hộp của bin dòng 1 bằng điểm dừng (hướng dẫn: bin + thùng cần lấy). */
  const openBin = (user: ReturnType<typeof userEvent.setup>) => openStop(user, "HN-A01-01-01-A");
  const keyOf = (call: unknown[]) =>
    (call[2] as { headers?: Record<string, string> } | undefined)?.headers?.["Idempotency-Key"];
  const apiError = (code: string, status = 409) => new ApiError(status, code, "x");
  const confirmCalls = (
    post: ReturnType<typeof mockFulfillmentApi>["post"],
    lineId = PICK_LINE_1,
  ) => post.mock.calls.filter(([url]) => url === confirmPath(lineId));
  const anyConfirm = (post: ReturnType<typeof mockFulfillmentApi>["post"]) =>
    post.mock.calls.filter(([url]) => String(url).endsWith("/confirmation"));

  it("hộp bin nói rõ vị trí cần đến và LPN cần lấy; KHÔNG có ô số lượng / mã hàng / vị trí", async () => {
    const user = userEvent.setup();
    walk();
    const card = await openBin(user);
    expect(within(card).getByText(L.targetLocation)).toBeInTheDocument();
    expect(within(card).getByText("HN-A01-01-01-A")).toBeInTheDocument();
    expect(within(card).getByText(L.targetLpn)).toBeInTheDocument();
    expect(within(card).getByText(LPN_1)).toBeInTheDocument();
    expect(within(card).queryByLabelText("Số lượng")).toBeNull();
    expect(within(card).queryByLabelText("Mã hàng")).toBeNull();
    // Chỉ một ô quét: LPN
    expect(within(card).getAllByRole("textbox")).toHaveLength(1);
  });

  it("bảng dòng có cột LPN, sắp theo mã vị trí rồi SKU", async () => {
    renderDetail(IDENTITIES.warehouseStaff, picking());
    const table = await screen.findByRole("table", { name: L.sectionTitle });
    expect(within(table).getByRole("columnheader", { name: L.column.lpn })).toBeInTheDocument();
    const rows = within(table).getAllByRole("row").slice(1);
    // Ô 0 là ô tick chọn thùng, ô 1 vị trí (không còn cột số thứ tự)
    expect(rows.map((row) => within(row).getAllByRole("cell")[1]?.textContent)).toEqual([
      "HN-A01-01-01-A",
      "HN-A01-01-02-A",
      "HN-A02-02-01-B",
    ]);
    expect(within(rows[0] as HTMLElement).getByText(LPN_1)).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText(LPN_2)).toBeInTheDocument();
  });

  it("bảng: người được gán bấm 'Xác nhận lấy' ở một dòng → POST confirmation {vị trí, LPN} của dòng đó", async () => {
    const user = userEvent.setup();
    const { post } = renderDetail(IDENTITIES.warehouseStaff, picking());
    const table = await screen.findByRole("table", { name: L.sectionTitle });
    const [first] = within(table).getAllByRole("row").slice(1);
    await user.click(
      within(first as HTMLElement).getByRole("button", { name: L.confirmRow.action }),
    );
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        confirmPath(PICK_LINE_1),
        { locationCode: "HN-A01-01-01-A", lpn: LPN_1 },
        { headers: { "Idempotency-Key": expect.any(String) } },
      ),
    );
  });

  it("bảng: 'Xác nhận lấy hết' hỏi lại rồi xác nhận lần lượt mọi dòng chờ lấy", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "success").mockImplementation(() => "");
    const { post } = renderDetail(IDENTITIES.warehouseStaff, picking());
    await user.click(await screen.findByRole("button", { name: L.confirmRow.all(3) }));
    const dialog = await screen.findByRole("dialog");
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: L.confirmRow.all(3) }));
    await waitFor(() => {
      for (const id of [PICK_LINE_1, PICK_LINE_2, PICK_LINE_3])
        expect(confirmCalls(post, id)).toHaveLength(1);
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(L.confirmRow.allDone(3)));
  });

  it("bảng: người không được gán → không có nút xác nhận lấy (BE vẫn re-check)", async () => {
    renderDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING", assignedUserId: OTHER_PICKER_ID }),
    );
    await screen.findByRole("table", { name: L.sectionTitle });
    expect(screen.queryByRole("button", { name: L.confirmRow.action })).toBeNull();
    expect(screen.queryByRole("button", { name: /Xác nhận lấy hết/ })).toBeNull();
  });

  it("màn đi lượt có MỘT ô quét LPN (cỡ gọn 40px ở cột phải, tự focus); không còn ô quét vị trí; không đọc sơ đồ kho", async () => {
    const { get } = walk();
    const field = await screen.findByLabelText(L.walkScan.label);
    expect(field).toHaveClass("h-10");
    expect(field).toHaveFocus();
    expect(screen.queryByLabelText(/quét.*vị trí/i)).toBeNull();
    expect(get.mock.calls.some(([url]) => String(url).includes("/layout"))).toBe(false);
  });

  it("quét LPN của một dòng chờ lấy → POST confirmation {locationCode của dòng, lpn} + Idempotency-Key, không cần chọn dòng / mở hộp", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await scanWalkLpn(user, LPN_1);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        confirmPath(PICK_LINE_1),
        { locationCode: "HN-A01-01-01-A", lpn: LPN_1 },
        { headers: { "Idempotency-Key": expect.any(String) } },
      ),
    );
    expect(await screen.findByText(L.done(1))).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    // Xong → ô xoá sạch và giữ focus để quét thùng kế
    const field = screen.getByLabelText(L.walkScan.label);
    expect(field).toHaveValue("");
    expect(field).toHaveFocus();
  });

  it("thứ tự nào cũng được: quét thùng dòng 3 (bin khác) trước, rồi dòng 1 — mỗi lần gửi vị trí riêng của dòng", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await scanWalkLpn(user, LPN_3);
    await waitFor(() => expect(confirmCalls(post, PICK_LINE_3)).toHaveLength(1));
    await scanWalkLpn(user, LPN_1);
    await waitFor(() => expect(confirmCalls(post, PICK_LINE_1)).toHaveLength(1));
    expect(confirmCalls(post, PICK_LINE_3)[0]?.[1]).toEqual({
      locationCode: "HN-A02-02-01-B",
      lpn: LPN_3,
    });
    expect(confirmCalls(post, PICK_LINE_1)[0]?.[1]).toEqual({
      locationCode: "HN-A01-01-01-A",
      lpn: LPN_1,
    });
  });

  it("LPN không phân biệt hoa thường, bỏ khoảng trắng; gửi LPN CỦA DÒNG, không phải chữ đã gõ", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await scanWalkLpn(user, ` ${LPN_1.toLowerCase()} `);
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(1));
    expect(confirmCalls(post)[0]?.[1]).toEqual({ locationCode: "HN-A01-01-01-A", lpn: LPN_1 });
  });

  it("quét lại thùng đã lấy rồi → vẫn là quét thành công: báo 'Đã lấy thùng …' (không lỗi), không gọi BE, không toast", async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    const { post } = walk({ lines: linesWith(["PICKED"]) });
    await scanWalkLpn(user, LPN_1);
    expect((await screen.findAllByText(LE.alreadyPicked(LPN_1))).length).toBeGreaterThan(0);
    expect(LE.alreadyPicked(LPN_1)).toBe(`Đã lấy thùng ${LPN_1}`);
    // Báo ở vùng "trạng thái" (xanh), không ở vùng "cảnh báo lỗi"
    expect(within(screen.getByRole("status")).getByText(LE.alreadyPicked(LPN_1))).toBeVisible();
    expect(within(screen.getByRole("alert")).queryByText(/./)).toBeNull();
    expect(error).not.toHaveBeenCalled();
    expect(anyConfirm(post)).toHaveLength(0);
  });

  it.each(["STAGED", "PUT_BACK"] as const)(
    "thùng %s cũng thuộc nhóm đã lấy: quét lại im lặng thành công, không gọi BE",
    async (status) => {
      const user = userEvent.setup();
      const { post } = walk({ lines: linesWith([status]) });
      await scanWalkLpn(user, LPN_1);
      expect((await screen.findAllByText(LE.alreadyPicked(LPN_1))).length).toBeGreaterThan(0);
      expect(within(screen.getByRole("alert")).queryByText(/./)).toBeNull();
      expect(anyConfirm(post)).toHaveLength(0);
    },
  );

  it("vừa xác nhận xong, danh sách chưa kịp tải lại (dòng vẫn Open) mà quét lặp → không gửi POST thứ hai", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await scanWalkLpn(user, LPN_1);
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(1));
    expect(await screen.findByText(L.done(1))).toBeInTheDocument();
    await scanWalkLpn(user, LPN_1);
    await scanWalkLpn(user, LPN_1);
    expect((await screen.findAllByText(LE.alreadyPicked(LPN_1))).length).toBeGreaterThan(0);
    expect(confirmCalls(post)).toHaveLength(1);
  });

  it("xác nhận xong rồi dòng bị báo thiếu ở nơi khác (tải lại thấy SHORT) → quét lại KHÔNG đọc là 'Đã lấy thùng', không gửi POST thứ hai", async () => {
    const user = userEvent.setup();
    let server = linesWith([]);
    const { post } = walk({
      pickLines: () => bePage(server, 0, 200),
      // BE ghi nhận xác nhận, nhưng dòng đã đổi sang SHORT trước lần tải lại kế tiếp
      confirm: () => {
        server = linesWith(["SHORT"]);
        return server[0];
      },
    });
    await scanWalkLpn(user, LPN_1);
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(1));
    await screen.findByText(L.done(1));
    await scanWalkLpn(user, LPN_1);
    expect((await screen.findAllByText(LE.notInTask)).length).toBeGreaterThan(0);
    expect(screen.queryByText(LE.alreadyPicked(LPN_1))).toBeNull();
    expect(confirmCalls(post)).toHaveLength(1);
  });

  it("BE vẫn trả PICK_LINE_NOT_OPEN (dòng đã lấy ở nơi khác) → im lặng: không toast, không lỗi tại ô, tải lại dữ liệu", async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    const { get } = walk({
      confirm: () => {
        throw apiError("PICK_LINE_NOT_OPEN");
      },
    });
    await screen.findByLabelText(L.walkScan.label);
    const reads = () => get.mock.calls.filter(([url]) => url === `${PATH}/pick-lines`).length;
    const before = reads();
    await scanWalkLpn(user, LPN_1);
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
    expect(error).not.toHaveBeenCalled();
    expect(screen.queryByText(LE.lineNotOpen)).toBeNull();
    expect(within(screen.getByRole("alert")).queryByText(/./)).toBeNull();
    expect(screen.getByLabelText(L.walkScan.label)).toHaveFocus();
  });

  it("mã không thuộc nhiệm vụ (LPN đơn khác, SKU, mã vạch) → 'Mã không thuộc nhiệm vụ này', không gọi BE", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await scanWalkLpn(user, "LPN-OF-ANOTHER-ORDER");
    expect((await screen.findAllByText(LE.notInTask)).length).toBeGreaterThan(0);
    expect(LE.notInTask).toBe("Mã không thuộc nhiệm vụ này");
    await scanWalkLpn(user, "TEE-BLK-M");
    expect(anyConfirm(post)).toHaveLength(0);
  });

  it("gõ tay không có máy quét: gõ LPN rồi bấm nút xác nhận", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await user.type(await screen.findByLabelText(L.walkScan.label), LPN_1);
    await user.click(screen.getByRole("button", { name: L.walkScan.submit }));
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(1));
  });

  it("quét LPN ngay trong hộp bin (bấm bin trên lộ trình) cũng xác nhận ngay, hộp đóng khi hết thùng", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    const card = await openBin(user);
    await scanCode(user, L.scanLpn, LPN_1, card);
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(1));
    expect(await screen.findByText(L.done(1))).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("báo thiếu vẫn mở được từ hộp bin (theo dòng, có vị trí)", async () => {
    const user = userEvent.setup();
    walk();
    const card = await openBin(user);
    await user.click(within(card).getByRole("button", { name: L.shortAction }));
    expect(await within(card).findByText(L.binShort.title("HN-A01-01-01-A"))).toBeInTheDocument();
    expect(within(card).getByLabelText(L.shortScanLocation)).toBeInTheDocument();
  });

  it("409 PICK_ITEM_MISMATCH (BE từ chối LPN) → lỗi tại ô nêu LPN ĐÚNG của dòng, ô xoá sạch để quét lại", async () => {
    const user = userEvent.setup();
    walk({
      confirm: () => {
        throw apiError("PICK_ITEM_MISMATCH");
      },
    });
    await scanWalkLpn(user, LPN_1);
    expect((await screen.findAllByText(LE.itemMismatch(LPN_1))).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(L.walkScan.label)).toHaveFocus();
    expect(screen.getByLabelText(L.walkScan.label)).toHaveValue("");
  });

  it("BE từ chối vị trí (PICK_LOCATION_MISMATCH) không còn câu 'sai vị trí' ở bước xác nhận", async () => {
    const user = userEvent.setup();
    walk({
      confirm: () => {
        throw apiError("PICK_LOCATION_MISMATCH");
      },
    });
    await scanWalkLpn(user, LPN_1);
    await waitFor(() => expect(screen.getByLabelText(L.walkScan.label)).toHaveFocus());
    expect(screen.queryByText(LE.locationMismatch("HN-A01-01-01-A"))).toBeNull();
  });

  it("quét hai lần cùng thùng khi đang chờ → chỉ một POST; thùng khác vẫn nhận", async () => {
    const user = userEvent.setup();
    const { post } = walk({
      confirm: () => new Promise(() => {}),
    });
    await scanWalkLpn(user, LPN_1);
    await scanWalkLpn(user, LPN_1);
    expect(confirmCalls(post)).toHaveLength(1);
    await scanWalkLpn(user, LPN_2);
    await waitFor(() => expect(confirmCalls(post, PICK_LINE_2)).toHaveLength(1));
  });

  it("lỗi mạng rồi quét lại cùng thùng → cùng Idempotency-Key; thùng khác → key khác", async () => {
    const user = userEvent.setup();
    const { post } = walk({
      confirm: () => {
        throw new ApiError(0, "NETWORK_ERROR", "offline");
      },
    });
    await scanWalkLpn(user, LPN_1);
    expect((await screen.findAllByText(LE.network)).length).toBeGreaterThan(0);
    await scanWalkLpn(user, LPN_1);
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(2));
    await scanWalkLpn(user, LPN_2);
    await waitFor(() => expect(confirmCalls(post, PICK_LINE_2)).toHaveLength(1));
    const first = confirmCalls(post);
    expect(keyOf(first[1] as unknown[])).toBe(keyOf(first[0] as unknown[]));
    expect(keyOf(confirmCalls(post, PICK_LINE_2)[0] as unknown[])).not.toBe(
      keyOf(first[0] as unknown[]),
    );
  });

  it("PICK_TASK_STATE_CONFLICT → báo + tải lại nhiệm vụ và dòng", async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    const { get } = walk({
      confirm: () => {
        throw apiError("PICK_TASK_STATE_CONFLICT");
      },
    });
    await screen.findByLabelText(L.walkScan.label);
    const reads = (url: string) => get.mock.calls.filter(([called]) => called === url).length;
    const before = { task: reads(PATH), lines: reads(`${PATH}/pick-lines`) };
    await scanWalkLpn(user, LPN_1);
    await waitFor(() => expect(error).toHaveBeenCalledWith(LE.taskState));
    await waitFor(() => expect(reads(PATH)).toBeGreaterThan(before.task));
    await waitFor(() => expect(reads(`${PATH}/pick-lines`)).toBeGreaterThan(before.lines));
  });

  it("bấm điểm dừng khác → hộp bin mở thùng ở bin đó (hướng dẫn, đi theo thứ tự nào cũng được)", async () => {
    const user = userEvent.setup();
    walk();
    const dialog = await openStop(user, "HN-A01-01-02-A");
    expect(within(dialog).getByText(L.confirmTitle(2))).toBeInTheDocument();
  });

  it("task chưa có dòng (đơn chỉ dòng in) → câu giải thích, không có thẻ xác nhận", async () => {
    renderDetail(IDENTITIES.warehouseStaff, picking(), { lines: [] });
    expect(await screen.findByText(L.noLines)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.submit })).toBeNull();
  });

  it("NV kho không được gán → chỉ thấy bảng dòng, không có thẻ xác nhận", async () => {
    renderDetail(
      IDENTITIES.warehouseStaff,
      apiTask({ pickStatus: "PICKING", assignedUserId: OTHER_PICKER_ID }),
    );
    expect(await screen.findByText(L.progress(0, 3))).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: `Chọn ${PICK_LINE_1}` })).toBeNull();
    expect(screen.queryByRole("button", { name: L.startPick(0) })).toBeNull();
    expect(screen.getByText(L.onlyAssignee)).toBeInTheDocument();
  });
});

describe("PickingDetail — task của kho khác mở trong tab (spec §2)", () => {
  it("không hiện task dưới kho sai, chuyển đi (danh mục không tra được → gốc tab)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderDetail(IDENTITIES.warehouseStaff, apiTask({ warehouseId: "wh-khac" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/warehouse-map"));
    expect(screen.queryByRole("button", { name: action.startPicking })).toBeNull();
  });

  it("Xem PDF phiếu lấy hàng: bấm là tạo PDF (GET pick-sheet) rồi mở ở tab mới, 'Tải PDF' lưu về máy; 422 PICK_SHEET_EMPTY → câu tiếng Việt", async () => {
    const user = userEvent.setup();
    const { get } = renderDetail(IDENTITIES.warehouseStaff, apiTask({ pickStatus: "PICKING" }));
    URL.createObjectURL = vi.fn(() => "blob:pick-sheet");
    URL.revokeObjectURL = vi.fn();
    const open = vi.spyOn(window, "open").mockImplementation(() => window);
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    const base = get.getMockImplementation();
    let fail = false;
    get.mockImplementation(async (url: string, config?: Parameters<typeof get>[1]) => {
      if (url === `${PATH}/pick-sheet`) {
        if (fail) throw new ApiError(422, "PICK_SHEET_EMPTY", "nothing to print");
        return {
          data: new Blob(["%PDF"]),
          headers: { "content-disposition": 'attachment; filename="phieu-lay-hang-T1.pdf"' },
        };
      }
      if (!base) throw new Error("thiếu mock GET");
      return base(url, config);
    });

    await user.click(await screen.findByRole("button", { name: PS.action }));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith("blob:pick-sheet", "_blank", "noopener,noreferrer"),
    );
    expect(saved).toEqual([]);

    await user.click(screen.getByRole("button", { name: PS.moreActions }));
    await user.click(screen.getByRole("button", { name: PS.download }));
    await waitFor(() => expect(saved).toEqual(["phieu-lay-hang-T1.pdf"]));
    expect(open).toHaveBeenCalledTimes(1);

    fail = true;
    await user.click(screen.getByRole("button", { name: PS.action }));
    expect(await screen.findByText(PS.errors.PICK_SHEET_EMPTY)).toBeInTheDocument();
  });
});
