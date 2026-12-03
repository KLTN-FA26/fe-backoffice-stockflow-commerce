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

import { LPN_1, LPN_2, PICK_LINE_1, apiPickLines } from "../__fixtures__/pick-lines";
import {
  WALK_ALL,
  linePath,
  openStop,
  renderPickingDetail as renderDetail,
} from "../__fixtures__/picking-detail";
import { IDENTITIES, mockFulfillmentApi, renderFulfillmentScreen } from "../__fixtures__/render";
import { OTHER_PICKER_ID, TASK_ID, apiTask, apiTaskLines, pickedTask } from "../__fixtures__/task";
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

describe("PickingDetail — xác nhận dòng lấy hàng: quét vị trí + LPN của thùng (docs 07 §4.2, BR-04, BR-10)", () => {
  const picking = () => apiTask({ pickStatus: "PICKING" });
  /** Vào thẳng màn đi lượt "lấy tất cả" (người được gán). */
  const walk = (options: Parameters<typeof renderDetail>[2] = {}) =>
    renderDetail(IDENTITIES.warehouseStaff, picking(), {
      ...(typeof options === "string" ? { userId: options } : options),
      searchParams: WALK_ALL,
    });
  /** Mở hộp quét của bin dòng 1 bằng điểm dừng (vị trí chưa nhận). */
  const openBin = (user: ReturnType<typeof userEvent.setup>) => openStop(user, "HN-A01-01-01-A");
  const keyOf = (call: unknown[]) =>
    (call[2] as { headers?: Record<string, string> } | undefined)?.headers?.["Idempotency-Key"];
  const apiError = (code: string, status = 409) => new ApiError(status, code, "x");
  const confirmCalls = (post: ReturnType<typeof mockFulfillmentApi>["post"]) =>
    post.mock.calls.filter(([url]) => url === confirmPath(PICK_LINE_1));

  // Ô quét lớn (ScanInput): máy quét hoặc gõ tay rồi Enter; vị trí trước, LPN sau (docs 07 §4.2 bước 5)
  async function scanLocation(user: ReturnType<typeof userEvent.setup>, location: string) {
    await user.type(screen.getByLabelText(L.scanLocation), `${location}{Enter}`);
  }
  async function scanLpn(user: ReturnType<typeof userEvent.setup>, lpn: string) {
    await user.type(await screen.findByLabelText(L.scanLpn), `${lpn}{Enter}`);
  }
  async function fillAndSubmit(
    user: ReturnType<typeof userEvent.setup>,
    location: string,
    lpn: string,
  ) {
    await scanLocation(user, location);
    await scanLpn(user, lpn);
  }

  it("hộp quét nói rõ bin cần đến và LPN cần lấy; KHÔNG có ô số lượng / mã hàng", async () => {
    const user = userEvent.setup();
    walk();
    const card = await openBin(user);
    expect(within(card).getByText(L.targetLocation)).toBeInTheDocument();
    expect(within(card).getByText("HN-A01-01-01-A")).toBeInTheDocument();
    expect(within(card).getByText(L.targetLpn)).toBeInTheDocument();
    expect(within(card).getByText(LPN_1)).toBeInTheDocument();
    expect(within(card).queryByLabelText("Số lượng")).toBeNull();
    expect(within(card).queryByLabelText("Mã hàng")).toBeNull();
  });

  it("bảng dòng có cột LPN, sắp theo mã vị trí rồi SKU", async () => {
    renderDetail(IDENTITIES.warehouseStaff, picking());
    const table = await screen.findByRole("table", { name: L.sectionTitle });
    expect(within(table).getByRole("columnheader", { name: L.column.lpn })).toBeInTheDocument();
    const rows = within(table).getAllByRole("row").slice(1);
    // Ô 0 là ô tick chọn thùng, ô 1 số thứ tự
    expect(rows.map((row) => within(row).getAllByRole("cell")[2]?.textContent)).toEqual([
      "HN-A01-01-01-A",
      "HN-A01-01-02-A",
      "HN-A02-02-01-B",
    ]);
    expect(within(rows[0] as HTMLElement).getByText(LPN_1)).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText(LPN_2)).toBeInTheDocument();
  });

  it("người được gán: quét vị trí rồi LPN → POST confirmation {locationCode, lpn} + Idempotency-Key", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await openBin(user);
    await fillAndSubmit(user, "HN-A01-01-01-A", LPN_1);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        confirmPath(PICK_LINE_1),
        { locationCode: "HN-A01-01-01-A", lpn: LPN_1 },
        { headers: { "Idempotency-Key": expect.any(String) } },
      ),
    );
    expect(await screen.findByText(L.done(1))).toBeInTheDocument();
    // Bin chỉ một thùng → lấy xong thì hộp đóng, quay về lộ trình
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("vị trí là ô quét lớn, không phải danh sách chọn mọi vị trí của kho (TU-5)", async () => {
    const user = userEvent.setup();
    const { get } = walk();
    const card = await openBin(user);
    // Thẻ xác nhận không có combobox chọn vị trí (ô "Dòng mỗi trang" của bảng Dòng đơn hàng nằm ngoài thẻ)
    expect(within(card).queryByRole("combobox")).toBeNull();
    // Cao ≥ 44px (R10): ô quét dùng h-12 (48px)
    expect(within(card).getByLabelText(L.scanLocation)).toHaveClass("h-12");
    expect(within(card).getByLabelText(L.scanLpn)).toHaveClass("h-12");
    // Không đọc sơ đồ kho để dựng danh sách — lỗi sơ đồ không còn ảnh hưởng việc lấy hàng
    expect(get.mock.calls.some(([url]) => String(url).includes("/layout"))).toBe(false);
  });

  it("chưa quét vị trí thì ô LPN bị khoá; quét xong vị trí đúng → mở ô LPN", async () => {
    const user = userEvent.setup();
    walk();
    await openBin(user);
    expect(screen.getByLabelText(L.scanLpn)).toBeDisabled();
    await scanLocation(user, "HN-A01-01-01-A");
    expect((await screen.findAllByText(L.locationOk("HN-A01-01-01-A"))).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(L.scanLpn)).toBeEnabled();
    expect(screen.getByLabelText(L.scanLpn)).toHaveFocus();
  });

  it("quét sai vị trí → báo ngay tại ô nêu vị trí ĐÚNG của dòng, không sang bước LPN, không gọi BE", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await openBin(user);
    await scanLocation(user, "HN-STAGE-01");
    expect(
      (await screen.findAllByText(LE.locationMismatch("HN-A01-01-01-A"))).length,
    ).toBeGreaterThan(0);
    expect(screen.getByLabelText(L.scanLpn)).toBeDisabled();
    expect(confirmCalls(post)).toHaveLength(0);
  });

  it("mã vị trí không phân biệt hoa thường, bỏ khoảng trắng — như BE; gửi mã CỦA DÒNG, không phải chữ đã gõ", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await openBin(user);
    await fillAndSubmit(user, " hn-a01-01-01-a ", LPN_1);
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(1));
    expect(confirmCalls(post)[0]?.[1]).toEqual({ locationCode: "HN-A01-01-01-A", lpn: LPN_1 });
  });

  it("gõ tay không có máy quét: gõ LPN rồi bấm nút Xác nhận dòng", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await openBin(user);
    await scanLocation(user, "HN-A01-01-01-A");
    await user.type(await screen.findByLabelText(L.scanLpn), LPN_1);
    await user.click(screen.getByRole("button", { name: L.scanLpnConfirm }));
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(1));
  });

  it("bấm 'Quét lại vị trí' → ô vị trí mở lại, ô LPN khoá", async () => {
    const user = userEvent.setup();
    walk();
    await openBin(user);
    await scanLocation(user, "HN-A01-01-01-A");
    await user.click(await screen.findByRole("button", { name: L.rescanLocation }));
    expect(screen.getByLabelText(L.scanLocation)).toBeEnabled();
    expect(screen.getByLabelText(L.scanLpn)).toBeDisabled();
  });

  it("BE vẫn từ chối vị trí (409 PICK_LOCATION_MISMATCH) → lỗi tại ô vị trí, ô mở lại để quét lại", async () => {
    const user = userEvent.setup();
    const { post } = walk({
      confirm: () => {
        throw apiError("PICK_LOCATION_MISMATCH");
      },
    });
    await openBin(user);
    await fillAndSubmit(user, "HN-A01-01-01-A", LPN_1);
    expect(
      (await screen.findAllByText(LE.locationMismatch("HN-A01-01-01-A"))).length,
    ).toBeGreaterThan(0);
    expect(screen.getByLabelText(L.scanLocation)).toBeEnabled();
    expect(screen.getByLabelText(L.scanLocation)).toHaveFocus();
    expect(confirmCalls(post)).toHaveLength(1);
  });

  it("409 PICK_ITEM_MISMATCH (quét SKU / LPN của đơn khác) → lỗi dưới ô LPN nêu LPN ĐÚNG của dòng, ô trống để quét lại", async () => {
    const user = userEvent.setup();
    walk({
      confirm: () => {
        throw apiError("PICK_ITEM_MISMATCH");
      },
    });
    await openBin(user);
    await fillAndSubmit(user, "HN-A01-01-01-A", "LPN-OF-ANOTHER-ORDER");
    expect((await screen.findAllByText(LE.itemMismatch(LPN_1))).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(L.scanLpn)).toHaveFocus();
    expect(screen.getByLabelText(L.scanLpn)).toHaveValue("");
  });

  it("quét hai lần khi đang chờ → chỉ một POST", async () => {
    const user = userEvent.setup();
    const { post } = walk({
      confirm: () => new Promise(() => {}),
    });
    await openBin(user);
    await fillAndSubmit(user, "HN-A01-01-01-A", LPN_1);
    await scanLpn(user, LPN_1);
    expect(confirmCalls(post)).toHaveLength(1);
  });

  it("lỗi mạng rồi quét lại cùng nội dung → cùng Idempotency-Key; LPN khác → key mới", async () => {
    const user = userEvent.setup();
    const { post } = walk({
      confirm: () => {
        throw new ApiError(0, "NETWORK_ERROR", "offline");
      },
    });
    await openBin(user);
    await fillAndSubmit(user, "HN-A01-01-01-A", LPN_1);
    expect(await screen.findByText(LE.network)).toBeInTheDocument();
    await scanLpn(user, LPN_1);
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(2));
    await scanLpn(user, LPN_2);
    await waitFor(() => expect(confirmCalls(post)).toHaveLength(3));
    const calls = confirmCalls(post);
    expect(keyOf(calls[1] as unknown[])).toBe(keyOf(calls[0] as unknown[]));
    expect(keyOf(calls[2] as unknown[])).not.toBe(keyOf(calls[0] as unknown[]));
  });

  it("PICK_TASK_STATE_CONFLICT → báo + tải lại nhiệm vụ và dòng", async () => {
    const user = userEvent.setup();
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    const { get } = walk({
      confirm: () => {
        throw apiError("PICK_TASK_STATE_CONFLICT");
      },
    });
    await openBin(user);
    const reads = (url: string) => get.mock.calls.filter(([called]) => called === url).length;
    const before = { task: reads(PATH), lines: reads(`${PATH}/pick-lines`) };
    await fillAndSubmit(user, "HN-A01-01-01-A", LPN_1);
    await waitFor(() => expect(error).toHaveBeenCalledWith(LE.taskState));
    await waitFor(() => expect(reads(PATH)).toBeGreaterThan(before.task));
    await waitFor(() => expect(reads(`${PATH}/pick-lines`)).toBeGreaterThan(before.lines));
  });

  it("bấm điểm dừng khác → hộp quét mở thùng ở bin đó (đi theo thứ tự nào cũng được)", async () => {
    const user = userEvent.setup();
    walk();
    const dialog = await openStop(user, "HN-A01-01-02-A");
    expect(within(dialog).getByText(L.confirmTitle(2))).toBeInTheDocument();
  });

  it("ô 'Quét vị trí' trên màn đi lượt: quét tem bin → mở hộp của bin đó, vị trí đã nhận, chỉ còn quét LPN", async () => {
    const user = userEvent.setup();
    const { post } = walk();
    await user.type(await screen.findByLabelText(L.walkScan.label), "hn-a01-01-02-a{Enter}");
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(L.confirmTitle(2))).toBeInTheDocument();
    expect(within(dialog).getByLabelText(L.scanLpn)).toBeEnabled();
    await scanLpn(user, LPN_2);
    await waitFor(() =>
      expect(
        post.mock.calls.some(([url]) => url === confirmPath(apiPickLines()[1]?.lineId ?? "")),
      ).toBe(true),
    );
  });

  it("quét tem bin không có thùng trong lượt → báo ngay tại ô, không mở hộp", async () => {
    const user = userEvent.setup();
    walk();
    await user.type(await screen.findByLabelText(L.walkScan.label), "HN-Z99{Enter}");
    expect((await screen.findAllByText(L.walkScan.notInWalk("HN-Z99"))).length).toBeGreaterThan(0);
    expect(screen.queryByRole("dialog")).toBeNull();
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

  it("In phiếu lấy hàng: bấm là tạo PDF (GET pick-sheet) rồi mở bản in; 422 PICK_SHEET_EMPTY → câu tiếng Việt", async () => {
    const user = userEvent.setup();
    const { get } = renderDetail(IDENTITIES.warehouseStaff, apiTask({ pickStatus: "PICKING" }));
    URL.createObjectURL = vi.fn(() => "blob:pick-sheet");
    URL.revokeObjectURL = vi.fn();
    const base = get.getMockImplementation();
    let fail = false;
    get.mockImplementation(async (url: string, config?: Parameters<typeof get>[1]) => {
      if (url === `${PATH}/pick-sheet`) {
        if (fail) throw new ApiError(422, "PICK_SHEET_EMPTY", "nothing to print");
        return { data: new Blob(["%PDF"]), headers: {} };
      }
      if (!base) throw new Error("thiếu mock GET");
      return base(url, config);
    });

    await user.click(await screen.findByRole("button", { name: PS.action }));
    expect(await screen.findByTitle(PS.preview)).toHaveAttribute("src", "blob:pick-sheet");
    await user.click(screen.getByRole("button", { name: PS.close }));

    fail = true;
    await user.click(screen.getByRole("button", { name: PS.action }));
    expect(await screen.findByText(PS.errors.PICK_SHEET_EMPTY)).toBeInTheDocument();
  });
});
